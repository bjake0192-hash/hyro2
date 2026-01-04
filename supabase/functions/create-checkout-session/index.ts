import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from 'npm:stripe@14.21.0'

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

    if (!stripeKey.startsWith('sk_test_') && !stripeKey.startsWith('sk_live_')) {
      const keyPrefix = stripeKey.substring(0, 12);
      throw new Error(`Invalid Stripe secret key format. Expected key starting with 'sk_test_' or 'sk_live_', but got key starting with '${keyPrefix}...'.`)
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    const body = await req.json()
    const { amount, description, metadata, success_url, cancel_url } = body

    if (!amount || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'amount is required and must be greater than 0' }),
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
        JSON.stringify({ error: 'Authorization header required' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Convert amount to pence (Stripe uses smallest currency unit)
    const amountInPence = Math.round(Number(amount) * 100)

    // Create Stripe Checkout Session for one-time payment
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'gbp',
            product_data: {
              name: description || 'Listing Support Service',
            },
            unit_amount: amountInPence,
          },
          quantity: 1,
        },
      ],
      success_url: success_url || `${Deno.env.get('SITE_URL') || 'https://usehyro.com'}/dashboard?payment=success`,
      cancel_url: cancel_url || `${Deno.env.get('SITE_URL') || 'https://usehyro.com'}/dashboard?payment=cancelled`,
      metadata: metadata || {},
    })

    return new Response(
      JSON.stringify({ url: session.url }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Create checkout session error:', error)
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

