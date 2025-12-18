// Supabase Edge Function to proxy DVLA Vehicle Enquiry API
// This keeps the API key secure and avoids CORS issues

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      status: 200, 
      headers: corsHeaders 
    })
  }

  try {
    // Get DVLA API key from environment variables
    // Set this in Supabase Dashboard: Project Settings > Edge Functions > Secrets
    // Key: DVLA_API_KEY
    // Value: vjpZSruC1A7HSW4cpQ27f91GreB599Kr215rotwD
    const dvlaApiKey = Deno.env.get('DVLA_API_KEY') || 'vjpZSruC1A7HSW4cpQ27f91GreB599Kr215rotwD'
    
    console.log('DVLA lookup - API key configured:', !!dvlaApiKey)
    
    if (!dvlaApiKey) {
      console.error('DVLA API key not configured')
      return new Response(
        JSON.stringify({ error: 'DVLA API key not configured' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Parse request body
    const body = await req.json()
    const { registrationNumber } = body

    console.log('DVLA lookup - Registration number received:', registrationNumber)

    if (!registrationNumber) {
      return new Response(
        JSON.stringify({ error: 'Registration number is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Clean registration number (remove spaces, uppercase)
    const cleanReg = registrationNumber.replace(/\s+/g, '').toUpperCase()
    console.log('DVLA lookup - Cleaned registration:', cleanReg)

    // Call DVLA Vehicle Enquiry API
    console.log('DVLA lookup - Calling DVLA API...')
    const dvlaResponse = await fetch(
      'https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles',
      {
        method: 'POST',
        headers: {
          'x-api-key': dvlaApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ registrationNumber: cleanReg }),
      }
    )

    console.log('DVLA lookup - Response status:', dvlaResponse.status)

    if (!dvlaResponse.ok) {
      const errorText = await dvlaResponse.text()
      let errorData: any = {}
      try {
        errorData = JSON.parse(errorText)
      } catch {
        errorData = { message: errorText }
      }
      
      console.error('DVLA lookup - Error response:', errorData)
      
      return new Response(
        JSON.stringify({ 
          error: errorData.errors?.[0]?.detail || errorData.message || 'Vehicle not found or invalid registration number',
          details: errorData 
        }),
        { 
          status: dvlaResponse.status, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const vehicleData = await dvlaResponse.json()
    console.log('DVLA lookup - Success! Vehicle data received:', Object.keys(vehicleData))

    return new Response(
      JSON.stringify(vehicleData),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  } catch (error: any) {
    console.error('DVLA lookup - Exception:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Internal server error',
        details: error.stack 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})

