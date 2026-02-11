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
    // Initialize Stripe
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (!stripeKey) {
      throw new Error('STRIPE_SECRET_KEY not configured')
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    // Initialize Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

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

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: 'Profile not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Check if account already exists
    if (profile.stripe_connect_account_id) {
      return new Response(
        JSON.stringify({ 
          accountId: profile.stripe_connect_account_id,
          message: 'Account already exists'
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Parse request body for additional info
    const body = await req.json().catch(() => ({}))
    const { email, country, businessType } = body

    // Create Stripe Connect Express account with autofill data
    const accountParams: any = {
      type: 'express',
      country: country || 'GB',
      email: email || profile.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: businessType || 'individual',
      business_profile: {
        name: profile.business_name || profile.company_name || profile.full_name,
        product_description: 'Equipment rental services',
        url: `https://usehyro.com/vendor/${profile.id}`, // Fallback URL
      },
      metadata: {
        user_id: user.id,
        profile_id: profile.id,
      },
    };

    // Add company or individual details based on type
    if (businessType === 'company') {
      accountParams.company = {
        name: profile.business_name || profile.company_name,
        phone: profile.phone,
      };
    } else {
      // Default to individual
      const fullName = profile.full_name || '';
      const nameParts = fullName.split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;

      accountParams.individual = {
        email: profile.email,
        first_name: firstName,
        last_name: lastName,
        phone: profile.phone,
      };
    }

    const account = await stripe.accounts.create(accountParams);

    // Update profile with account ID
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        stripe_connect_account_id: account.id,
        stripe_connect_account_status: 'pending',
        stripe_connect_onboarding_complete: false,
        stripe_connect_payouts_enabled: false,
        stripe_connect_charges_enabled: false,
      })
      .eq('id', user.id)

    if (updateError) {
      console.error('Error updating profile:', updateError)
      // Account was created but profile update failed - this is a problem
      // In production, you might want to delete the account or retry
    }

    return new Response(
      JSON.stringify({ 
        accountId: account.id,
        onboardingRequired: true,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Error creating connected account:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Failed to create connected account',
        type: error.type || 'unknown',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})

