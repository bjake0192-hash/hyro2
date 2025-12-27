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

    // Parse request body
    const body = await req.json()
    const { bookingId, amount, listingId, ownerId } = body

    if (amount === undefined || amount === null) {
      return new Response(
        JSON.stringify({ error: 'Missing required field: amount' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const amountNumber = typeof amount === 'string' ? parseFloat(amount) : Number(amount)
    
    if (isNaN(amountNumber) || amountNumber <= 0) {
      return new Response(
        JSON.stringify({ error: `Invalid amount: ${amount}. Must be a positive number.` }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Get listing and owner info to calculate commission
    let vendorAccountId: string | null = null
    let commissionAmount = 0

    if (listingId && ownerId) {
      // Get listing to find commission rate (and daily_rate for global tiers)
      const { data: listing } = await supabase
        .from('listings')
        .select('commission_rate, owner_id, daily_rate')
        .eq('id', listingId)
        .single()

      // Get global commission settings (singleton)
      const { data: globalSettings } = await supabase
        .from('global_commission_settings')
        .select('effective_from, tiers')
        .eq('id', 1)
        .single()

      // Get vendor's Stripe Connect account
      const { data: vendorProfile } = await supabase
        .from('profiles')
        .select('stripe_connect_account_id, stripe_connect_account_status, stripe_connect_charges_enabled')
        .eq('id', ownerId)
        .single()

      if (vendorProfile?.stripe_connect_account_id && 
          vendorProfile.stripe_connect_account_status === 'active' &&
          vendorProfile.stripe_connect_charges_enabled) {
        vendorAccountId = vendorProfile.stripe_connect_account_id
        
        // Calculate commission (platform fee)
        const DEFAULT_COMMISSION_RATE = 0.10

        const today = new Date().toISOString().slice(0, 10)
        const effectiveFrom: string | null = globalSettings?.effective_from ?? null
        const tiers: any[] = Array.isArray(globalSettings?.tiers) ? globalSettings!.tiers : []

        const getGlobalRate = (dailyRate: number): number | null => {
          if (!effectiveFrom || effectiveFrom > today) return null
          for (const tier of tiers) {
            const from = typeof tier?.price_from === 'number' ? tier.price_from : null
            const to = typeof tier?.price_to === 'number' ? tier.price_to : null
            const rate = typeof tier?.commission_rate === 'number' ? tier.commission_rate : null
            if (rate == null) continue
            if (from == null && to == null) continue
            const lowerOk = from == null ? true : dailyRate >= from
            const upperOk = to == null ? true : dailyRate <= to
            if (lowerOk && upperOk) return rate
          }
          return null
        }

        const listingDailyRate = typeof listing?.daily_rate === 'number' ? listing.daily_rate : null
        const globalRate = listingDailyRate == null ? null : getGlobalRate(listingDailyRate)
        const commissionRate = globalRate ?? listing?.commission_rate ?? DEFAULT_COMMISSION_RATE
        commissionAmount = Math.round(amountNumber * commissionRate)
      }
    }

    const amountInPence = Math.round(amountNumber)
    const commissionInPence = commissionAmount

    // Create payment intent
    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount: amountInPence,
      currency: 'gbp',
      metadata: {
        bookingId: bookingId || 'pending',
        listingId: listingId || '',
        ownerId: ownerId || '',
      },
      automatic_payment_methods: {
        enabled: true,
      },
    }

    // If vendor has Connect account, use Connect for split payment
    if (vendorAccountId && commissionInPence > 0) {
      paymentIntentParams.application_fee_amount = commissionInPence
      paymentIntentParams.on_behalf_of = vendorAccountId
      paymentIntentParams.transfer_data = {
        destination: vendorAccountId,
      }
    }

    const paymentIntent = await stripe.paymentIntents.create(paymentIntentParams)

    return new Response(
      JSON.stringify({ 
        clientSecret: paymentIntent.client_secret,
        mode: paymentIntent.livemode ? 'live' : 'test',
        accountId: vendorAccountId || null,
        commissionAmount: commissionInPence,
        usingConnect: !!vendorAccountId,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error: any) {
    console.error('Payment intent creation error:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Failed to create payment intent',
        type: error.type || 'unknown',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})

