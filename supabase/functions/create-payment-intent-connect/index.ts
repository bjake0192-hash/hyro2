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

    // Determine business type from profile
    const determinedBusinessType = businessType || 
      (profile.is_business || profile.business_name ? 'company' : 'individual')

    // Extract name parts from full_name
    const nameParts = (profile.full_name || '').trim().split(' ')
    const firstName = nameParts[0] || ''
    const lastName = nameParts.slice(1).join(' ') || ''

    // Get country code (Stripe expects ISO codes like 'GB', 'US', etc.)
    const countryCode = country || profile.country_code || profile.country || 'GB'
    // Normalize to 2-letter ISO code if needed (Stripe requires 2-letter codes)
    const normalizedCountry = countryCode.length === 2 ? countryCode.toUpperCase() : 
      (countryCode === 'United Kingdom' || countryCode === 'UK' ? 'GB' : 
       countryCode === 'United States' || countryCode === 'USA' ? 'US' : countryCode)

    // Build address object if available
    const address: any = {}
    if (profile.address_line1) address.line1 = profile.address_line1
    if (profile.address_line2) address.line2 = profile.address_line2
    if (profile.city) address.city = profile.city
    if (profile.state) address.state = profile.state
    if (profile.postal_code) address.postal_code = profile.postal_code
    // Use country_code for address (Stripe expects ISO codes)
    if (profile.country_code) {
      address.country = profile.country_code.toUpperCase()
    } else if (profile.country) {
      // Try to normalize country name to code
      const countryMap: { [key: string]: string } = {
        'United Kingdom': 'GB',
        'UK': 'GB',
        'United States': 'US',
        'USA': 'US',
      }
      address.country = countryMap[profile.country] || profile.country
    }

    // Build account creation object with pre-filled data
    const accountData: any = {
      type: 'express',
      country: normalizedCountry,
      email: email || profile.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: determinedBusinessType,
      metadata: {
        user_id: user.id,
        profile_id: profile.id,
      },
    }

    // Pre-fill business profile if business account
    if (determinedBusinessType === 'company' && profile.business_name) {
      accountData.business_profile = {
        name: profile.business_name,
        support_email: profile.email,
        support_phone: profile.phone || undefined,
      }
      
      // Add company information
      accountData.company = {
        name: profile.business_name,
        phone: profile.phone || undefined,
      }
      
      if (Object.keys(address).length > 0) {
        accountData.company.address = address
      }
      
      // Add tax ID if available
      if (profile.tax_id) {
        accountData.company.tax_id = profile.tax_id
      } else if (profile.vat_registration_number) {
        // Use VAT number as tax ID if tax_id not available
        accountData.company.tax_id = profile.vat_registration_number
      }
      
      // Add company number if available (UK companies)
      if (profile.company_number) {
        accountData.company.registration_number = profile.company_number
      }
    }

    // Pre-fill individual information (always include for Express accounts)
    accountData.individual = {
      email: profile.email,
      first_name: firstName,
      last_name: lastName,
    }
    
    if (profile.phone) {
      accountData.individual.phone = profile.phone
    }
    
    if (Object.keys(address).length > 0) {
      accountData.individual.address = address
    }

    // Create Stripe Connect Express account with pre-filled data
    const account = await stripe.accounts.create(accountData)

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

