import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from 'npm:stripe@14.21.0'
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
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    
    if (!stripeKey) {
      throw new Error('Stripe secret key not configured. Please set STRIPE_SECRET_KEY in Supabase Edge Function secrets.')
    }

    // Validate that it's a secret key (starts with sk_test_ or sk_live_)
    if (!stripeKey.startsWith('sk_test_') && !stripeKey.startsWith('sk_live_')) {
      const keyPrefix = stripeKey.substring(0, 12);
      throw new Error(`Invalid Stripe secret key format. Expected key starting with 'sk_test_' or 'sk_live_', but got key starting with '${keyPrefix}...'. Please check your STRIPE_SECRET_KEY in Supabase Edge Function secrets. Make sure you're using the SECRET key (starts with sk_), not the publishable key (starts with pk_).`)
    }

    // Log key prefix for debugging (without exposing full key)
    const keyPrefix = stripeKey.substring(0, 12);
    const keyMode = stripeKey.startsWith('sk_test_') ? 'test' : 'live';
    console.log('Creating subscription session with Stripe key:', {
      prefix: keyPrefix + '...',
      mode: keyMode,
    });

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    const body = await req.json()
    const { price_id, plan_type, success_url, cancel_url } = body

    if (!price_id) {
      return new Response(
        JSON.stringify({ error: 'price_id is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Get user from auth header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid user token' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Validate that the price exists and is a recurring price
    try {
      const price = await stripe.prices.retrieve(price_id);
      
      if (!price) {
        return new Response(
          JSON.stringify({ error: `Price ${price_id} not found in Stripe` }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      // Check if it's a recurring price
      if (!price.recurring) {
        return new Response(
          JSON.stringify({ 
            error: `Price ${price_id} is not a recurring price. Subscription checkout requires a recurring price. Please check your Stripe product configuration and ensure you're using a subscription price (not a one-time payment price).`,
            price_type: price.type,
            price_id: price.id
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      console.log('Validated price:', {
        id: price.id,
        type: price.type,
        recurring: price.recurring ? {
          interval: price.recurring.interval,
          interval_count: price.recurring.interval_count
        } : null,
        active: price.active
      });
    } catch (priceError: any) {
      console.error('Error validating price:', priceError);
      return new Response(
        JSON.stringify({ 
          error: `Failed to validate price: ${priceError.message || 'Unknown error'}. Please check that the price_id is correct and exists in your Stripe account.`,
          price_id: price_id
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }
    
    // Create Stripe Checkout Session for subscription
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: price_id,
          quantity: 1,
        },
      ],
      success_url: success_url || `${Deno.env.get('SITE_URL') || 'https://usehyro.com'}/upgrade?session_id={CHECKOUT_SESSION_ID}&plan=${plan_type || 'corporate'}`,
      cancel_url: cancel_url || `${Deno.env.get('SITE_URL') || 'https://usehyro.com'}/upgrade`,
      metadata: {
        plan_type: plan_type || 'corporate',
        user_id: user.id,
      },
      subscription_data: {
        metadata: {
          plan_type: plan_type || 'corporate',
          user_id: user.id,
        },
      },
    })

    return new Response(
      JSON.stringify({ url: session.url }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Create subscription session error:', error)
    return new Response(
      JSON.stringify({
        error: error.message || 'Internal server error',
        details: error.stack
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})

