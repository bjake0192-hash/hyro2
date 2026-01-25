import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from 'npm:stripe@15.7.0'
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
    
    if (!stripeKey) throw new Error('STRIPE_SECRET_KEY not configured')
    if (!webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET not configured')

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
      typescript: true,
    })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const signature = req.headers.get('stripe-signature')
    if (!signature) {
      return new Response(JSON.stringify({ error: 'No signature' }), { status: 400, headers: corsHeaders })
    }

    const body = await req.text()
    let event;
    try {
        event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret)
    } catch (err: any) {
        console.error(`Webhook signature verification failed: ${err.message}`)
        return new Response(JSON.stringify({ error: `Webhook signature verification failed: ${err.message}` }), { status: 400, headers: corsHeaders })
    }

    console.log(`Processing event: ${event.type}`, event.id)

    switch (event.type) {
        case 'checkout.session.completed': {
            const session = event.data.object as Stripe.Checkout.Session;
            await handleCheckoutSessionCompleted(session, supabase);
            break;
        }
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
            const subscription = event.data.object as Stripe.Subscription;
            await handleSubscriptionUpdated(subscription, supabase, event.type);
            break;
        }
        default:
            console.log(`Unhandled event type: ${event.type}`)
    }

    return new Response(JSON.stringify({ received: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (error: any) {
      console.error('Webhook error:', error)
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders })
  }
})

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session, supabase: any) {
    const mode = session.mode;
    const metadata = session.metadata || {};
    let userId = metadata.user_id; 
    
    // Fallback: try to find user by email if user_id is missing
    if (!userId && session.customer_details?.email) {
       console.log(`User ID missing in metadata. Looking up by email: ${session.customer_details.email}`);
       const { data } = await supabase.from('profiles').select('id').eq('email', session.customer_details.email).single();
       if (data) {
           userId = data.id;
           console.log(`Found user ID by email: ${userId}`);
       }
    }

    if (!userId) {
        console.error('User not found for session:', session.id);
        return;
    }

    if (mode === 'subscription') {
        const planType = metadata.plan_type;
        if (planType) {
            const updates: any = {
                account_type: planType,
                is_corporate_account: true, // Assuming paid plans are corporate or similar
                subscription_status: 'active'
            };
            
            // Only update subscription IDs if we have them
            if (session.subscription) {
                updates.subscription_id = session.subscription;
            }
            if (session.customer) {
                updates.stripe_customer_id = session.customer;
            }

            const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
            
            if (error) {
                console.error(`Error updating profile ${userId}:`, error);
                // Fallback: if columns don't exist, try updating just account_type
                if (error.message?.includes('column') && error.message?.includes('does not exist')) {
                    console.log('Retrying with minimal updates...');
                    await supabase.from('profiles').update({
                        account_type: planType,
                        is_corporate_account: true
                    }).eq('id', userId);
                }
            } else {
                console.log(`Updated profile ${userId} to plan ${planType}`);
            }
        }
    }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription, supabase: any, eventType: string) {
    const status = subscription.status;
    const customerId = subscription.customer as string;

    // Find profile by customer ID
    // Note: If stripe_customer_id column doesn't exist, this query will fail.
    // We assume it exists or will be added. 
    // If it fails, we catch the error.
    
    try {
        const { data: profile, error: fetchError } = await supabase
            .from('profiles')
            .select('id')
            .eq('stripe_customer_id', customerId)
            .single();
        
        if (fetchError) {
             console.error(`Error finding profile for customer ${customerId}:`, fetchError);
             return;
        }

        if (profile) {
            const updates: any = {
                subscription_status: status
            };

            if (eventType === 'customer.subscription.deleted') {
                updates.account_type = 'free'; // Revert to free
                updates.is_corporate_account = false;
            }

            const { error } = await supabase.from('profiles').update(updates).eq('id', profile.id);
            
            if (error) {
                console.error(`Error updating subscription status for profile ${profile.id}:`, error);
            } else {
                console.log(`Updated subscription status for profile ${profile.id} to ${status}`);
            }
        } else {
            console.warn(`No profile found for Stripe customer ${customerId}`);
        }
    } catch (err) {
        console.error('Error handling subscription update:', err);
    }
}
