import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from 'npm:stripe@14.21.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
}

Deno.serve(async (req: Request) => {
  console.log('Payment intent function called:', {
    method: req.method,
    url: req.url,
    timestamp: new Date().toISOString(),
  });

  if (req.method === 'OPTIONS') {
    console.log('Handling OPTIONS preflight request');
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    })
  }

  try {
    // Check for Stripe secret key early
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    
    if (!stripeKey) {
      console.error('STRIPE_SECRET_KEY is not set in environment variables');
      return new Response(
        JSON.stringify({ 
          error: 'Stripe secret key not configured. Please set STRIPE_SECRET_KEY in Supabase Edge Function secrets.',
          type: 'configuration_error'
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Validate key format
    if (!stripeKey.startsWith('sk_test_') && !stripeKey.startsWith('sk_live_')) {
      console.error('Invalid Stripe key format:', stripeKey.substring(0, 12) + '...');
      return new Response(
        JSON.stringify({ 
          error: 'Invalid Stripe secret key format. Key must start with sk_test_ or sk_live_',
          type: 'configuration_error'
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Log key prefix for debugging (without exposing full key)
    const keyPrefix = stripeKey.substring(0, 12);
    const keyMode = stripeKey.startsWith('sk_test_') ? 'test' : stripeKey.startsWith('sk_live_') ? 'live' : 'unknown';
    console.log('Creating payment intent with Stripe key:', {
      prefix: keyPrefix + '...',
      mode: keyMode,
      accountId: stripeKey.split('_')[2]?.substring(0, 8) || 'unknown'
    });

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    // Parse request body with error handling
    let requestBody;
    try {
      requestBody = await req.json();
    } catch (parseError: any) {
      console.error('Failed to parse request body:', parseError);
      return new Response(
        JSON.stringify({ error: 'Invalid JSON in request body', details: parseError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { bookingId, amount } = requestBody;
    
    console.log('Received payment intent request:', {
      hasBookingId: !!bookingId,
      amount: amount,
      amountType: typeof amount,
    });

    if (amount === undefined || amount === null) {
      return new Response(
        JSON.stringify({ error: 'Missing required field: amount' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    const amountNumber = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
    
    if (isNaN(amountNumber) || amountNumber <= 0) {
      return new Response(
        JSON.stringify({ error: `Invalid amount: ${amount}. Must be a positive number.` }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // bookingId is optional - can be "pending" for bookings created after payment
    const finalBookingId = bookingId || "pending"

    const amountInPence = Math.round(amountNumber);
    
    console.log('Creating payment intent with:', {
      amountInPence: amountInPence,
      currency: 'gbp',
      bookingId: finalBookingId,
    });
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInPence,
      currency: 'gbp',
      metadata: {
        bookingId: finalBookingId,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    })

    // Extract account ID from the secret key (the part after sk_test_ or sk_live_)
    const secretKeyAccountId = stripeKey.split('_')[2]?.substring(0, 8) || 'unknown';
    
    // Log payment intent details for debugging
    const intentMode = paymentIntent.livemode ? 'live' : 'test';
    console.log('Payment intent created:', {
      id: paymentIntent.id,
      clientSecretPrefix: paymentIntent.client_secret?.substring(0, 20) + '...',
      mode: intentMode,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      accountId: secretKeyAccountId
    });

    return new Response(
      JSON.stringify({ 
        clientSecret: paymentIntent.client_secret,
        mode: intentMode, // Include mode for validation
        accountId: secretKeyAccountId // Account ID from the secret key used to create the intent
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Payment intent creation error:', error);
    console.error('Error stack:', error?.stack);
    console.error('Error name:', error?.name);
    
    // Extract detailed error information
    let errorMessage = 'Failed to create payment intent';
    let errorDetails = null;
    
    if (error?.message) {
      errorMessage = error.message;
    }
    
    // Handle Stripe-specific errors
    if (error?.type) {
      errorMessage = `Stripe ${error.type}: ${error.message || errorMessage}`;
      errorDetails = {
        type: error.type,
        code: error.code,
        param: error.param,
        decline_code: error.decline_code,
      };
    }
    
    // Handle network/connection errors
    if (error?.name === 'TypeError' && error?.message?.includes('fetch')) {
      errorMessage = 'Network error connecting to Stripe API. Please check your internet connection and try again.';
      errorDetails = { type: 'network_error' };
    }
    
    // Log full error for debugging
    console.error('Full error details:', {
      message: errorMessage,
      type: error?.type,
      code: error?.code,
      statusCode: error?.statusCode,
      name: error?.name,
      stack: error?.stack,
    });
    
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        details: errorDetails,
        type: error?.type || error?.name || 'unknown',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
