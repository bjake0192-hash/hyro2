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
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    })
  }

  try {
    // Initialize Stripe
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    const webhookSecret = Deno.env.get('STRIPE_CONNECT_WEBHOOK_SECRET')
    
    if (!stripeKey) {
      throw new Error('STRIPE_SECRET_KEY not configured')
    }
    if (!webhookSecret) {
      throw new Error('STRIPE_CONNECT_WEBHOOK_SECRET not configured')
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2024-11-20.acacia',
      typescript: true,
    })

    // Initialize Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get webhook signature
    const signature = req.headers.get('stripe-signature')
    if (!signature) {
      return new Response(
        JSON.stringify({ error: 'No signature' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Get raw body for signature verification
    const body = await req.text()

    // Verify webhook signature (use async version for Deno)
    let event: Stripe.Event
    try {
      event = await stripe.webhooks.constructEventAsync(
        body,
        signature,
        webhookSecret
      )
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message)
      return new Response(
        JSON.stringify({ error: `Webhook signature verification failed: ${err.message}` }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Handle different event types
    switch (event.type) {
      case 'account.updated': {
        const account = event.data.object as Stripe.Account
        
        // Find profile by Stripe Connect account ID
        const { data: profiles, error } = await supabase
          .from('profiles')
          .select('id')
          .eq('stripe_connect_account_id', account.id)
          .limit(1)

        if (profiles && profiles.length > 0) {
          const profileId = profiles[0].id
          
          // Determine account status
          // For Express accounts, onboarding is complete when:
          // - details_submitted is true (all required info provided)
          // - charges_enabled is true (account can accept payments)
          const isOnboardingComplete = account.details_submitted === true && account.charges_enabled === true
          const accountStatus = isOnboardingComplete ? 'active' : 
                               account.charges_enabled === false && account.details_submitted === true ? 'restricted' :
                               'pending'
          
          // Update profile with account status
          const { error: updateError } = await supabase
            .from('profiles')
            .update({
              stripe_connect_account_status: accountStatus,
              stripe_connect_onboarding_complete: isOnboardingComplete,
              stripe_connect_payouts_enabled: account.payouts_enabled || false,
              stripe_connect_charges_enabled: account.charges_enabled || false,
            })
            .eq('id', profileId)

          if (updateError) {
            console.error('Error updating profile:', updateError)
          } else {
            console.log(`Updated profile ${profileId} with account status: ${accountStatus}`, {
              details_submitted: account.details_submitted,
              charges_enabled: account.charges_enabled,
              payouts_enabled: account.payouts_enabled,
              onboarding_complete: isOnboardingComplete,
            })
          }
        }
        break
      }

      case 'account.application.deauthorized': {
        const account = event.data.object as Stripe.Account
        
        // Find and update profile
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id')
          .eq('stripe_connect_account_id', account.id)
          .limit(1)

        if (profiles && profiles.length > 0) {
          await supabase
            .from('profiles')
            .update({
              stripe_connect_account_status: 'rejected',
              stripe_connect_onboarding_complete: false,
              stripe_connect_payouts_enabled: false,
              stripe_connect_charges_enabled: false,
            })
            .eq('id', profiles[0].id)
        }
        break
      }

      case 'payout.paid':
      case 'payout.failed': {
        // Log payout events for tracking
        const payout = event.data.object as Stripe.Payout
        console.log(`Payout ${event.type}:`, {
          payoutId: payout.id,
          amount: payout.amount,
          currency: payout.currency,
          destination: payout.destination,
        })
        // You could update a payouts table here if needed
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return new Response(
      JSON.stringify({ received: true }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Webhook error:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Webhook processing failed',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})

