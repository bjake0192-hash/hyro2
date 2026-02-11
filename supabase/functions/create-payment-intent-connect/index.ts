import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from 'npm:stripe@14.21.0'
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
}

Deno.serve(async (req: Request) => {
  console.log('Connect payment intent function called:', {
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

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    // Initialize Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Parse request body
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

    const { bookingId, amount, listingId, ownerId } = requestBody;
    
    console.log('Received Connect payment intent request:', {
      hasBookingId: !!bookingId,
      hasListingId: !!listingId,
      hasOwnerId: !!ownerId,
      amount: amount,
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

    // Get listing owner's profile to find their Stripe Connect account
    let ownerProfile;
    if (ownerId) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('stripe_connect_account_id, stripe_connect_charges_enabled, stripe_connect_onboarding_complete')
        .eq('id', ownerId)
        .single();

      if (profileError) {
        console.error('Error fetching owner profile:', profileError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch vendor account information' }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      ownerProfile = profile;
    } else if (listingId) {
      // Fallback: get owner from listing
      const { data: listing, error: listingError } = await supabase
        .from('listings')
        .select('owner_id')
        .eq('id', listingId)
        .single();

      if (listingError || !listing) {
        console.error('Error fetching listing:', listingError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch listing information' }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('stripe_connect_account_id, stripe_connect_charges_enabled, stripe_connect_onboarding_complete')
        .eq('id', listing.owner_id)
        .single();

      if (profileError) {
        console.error('Error fetching owner profile:', profileError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch vendor account information' }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      ownerProfile = profile;
    } else {
      return new Response(
        JSON.stringify({ error: 'Missing required field: either ownerId or listingId must be provided' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check if vendor has a connected account
    if (!ownerProfile?.stripe_connect_account_id) {
      console.log('Vendor does not have Stripe Connect account, falling back to regular payment');
      // Fallback to regular payment intent (platform receives full amount)
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amountNumber),
        currency: 'gbp',
        metadata: {
          bookingId: bookingId || 'pending',
          listingId: listingId || '',
          ownerId: ownerId || '',
        },
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return new Response(
        JSON.stringify({ 
          clientSecret: paymentIntent.client_secret,
          mode: paymentIntent.livemode ? 'live' : 'test',
          accountId: stripeKey.split('_')[2]?.substring(0, 8) || 'unknown',
          isConnect: false,
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check if connected account is ready
    if (!ownerProfile.stripe_connect_charges_enabled || !ownerProfile.stripe_connect_onboarding_complete) {
      return new Response(
        JSON.stringify({ 
          error: 'Vendor Stripe Connect account is not fully set up. Please complete onboarding.',
          requiresOnboarding: true,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Get listing to calculate commission
    let commissionRate = 0.15; // Default 15% commission
    if (listingId) {
      const { data: listing, error: listingError } = await supabase
        .from('listings')
        .select('commission_rate')
        .eq('id', listingId)
        .single();

      if (!listingError && listing?.commission_rate) {
        commissionRate = listing.commission_rate;
      }
    }

    // Calculate application fee (platform commission)
    const amountInPence = Math.round(amountNumber);
    const applicationFeeAmount = Math.round(amountInPence * commissionRate);

    console.log('Creating Connect payment intent:', {
      amountInPence,
      applicationFeeAmount,
      commissionRate,
      connectedAccountId: ownerProfile.stripe_connect_account_id,
    });

    // Create payment intent using Stripe Connect destination charge
    // This creates the payment on the platform account and automatically transfers to the connected account
    // The application_fee_amount is the platform commission, and the rest goes to the connected account
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInPence,
      currency: 'gbp',
      application_fee_amount: applicationFeeAmount, // Platform commission
      transfer_data: {
        destination: ownerProfile.stripe_connect_account_id, // Connected account receives the payment
      },
      // Note: on_behalf_of is optional for destination charges but can be included for clarity
      on_behalf_of: ownerProfile.stripe_connect_account_id,
      metadata: {
        bookingId: bookingId || 'pending',
        listingId: listingId || '',
        ownerId: ownerId || '',
        commissionRate: commissionRate.toString(),
        connectedAccountId: ownerProfile.stripe_connect_account_id,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Extract account ID from the secret key
    const secretKeyAccountId = stripeKey.split('_')[2]?.substring(0, 8) || 'unknown';
    
    // Log payment intent details for debugging
    const intentMode = paymentIntent.livemode ? 'live' : 'test';
    console.log('Connect payment intent created:', {
      id: paymentIntent.id,
      clientSecretPrefix: paymentIntent.client_secret?.substring(0, 20) + '...',
      mode: intentMode,
      amount: paymentIntent.amount,
      applicationFeeAmount: paymentIntent.application_fee_amount,
      currency: paymentIntent.currency,
      connectedAccountId: ownerProfile.stripe_connect_account_id,
    });

    return new Response(
      JSON.stringify({ 
        clientSecret: paymentIntent.client_secret,
        mode: intentMode,
        accountId: secretKeyAccountId,
        isConnect: true,
        connectedAccountId: ownerProfile.stripe_connect_account_id,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Connect payment intent creation error:', error);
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
