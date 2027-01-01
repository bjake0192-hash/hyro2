import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from "npm:stripe@15.7.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { quoteHire } from "../_shared/hireQuote.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization header" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return json({ error: "Stripe is not configured" }, 500);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const { paymentIntentId, booking } = await req.json();
    if (!paymentIntentId || !booking?.listing_id) {
      return json({ error: "paymentIntentId and booking are required" }, 400);
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (paymentIntent.status !== "succeeded") {
      return json({ error: "Payment has not succeeded" }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    let quote;
    try {
      quote = await quoteHire(admin, {
        listingId: booking.listing_id,
        startDate: booking.start_date,
        endDate: booking.end_date,
        discountCodeId: booking.discount_code_id,
      });
    } catch (quoteError: any) {
      return json({ error: quoteError.message || "Unable to price this booking" }, 400);
    }

    if (paymentIntent.amount !== quote.amountPence) {
      return json({ error: "Payment amount does not match the server-priced booking total" }, 400);
    }

    if (paymentIntent.metadata?.listingId && paymentIntent.metadata.listingId !== booking.listing_id) {
      return json({ error: "Payment listing does not match booking" }, 400);
    }
    if (paymentIntent.metadata?.renterId && paymentIntent.metadata.renterId !== userData.user.id) {
      return json({ error: "Payment does not belong to this user" }, 403);
    }

    const listing = { owner_id: quote.ownerId, commission_rate: quote.commissionRate };
    const feePercentage = Number(listing.commission_rate ?? 10);
    const totalAmount = quote.total;
    const insertPayload = {
      listing_id: booking.listing_id,
      renter_id: userData.user.id,
      owner_id: listing.owner_id,
      start_date: booking.start_date,
      end_date: booking.end_date,
      total_amount: totalAmount,
      status: "confirmed",
      payment_status: "paid",
      stripe_payment_intent_id: paymentIntent.id,
      delivery_address: booking.delivery_address ?? null,
      delivery_notes: booking.delivery_notes ?? null,
      extras: booking.extras ?? [],
      subtotal: quote.subtotal,
      tax_amount: quote.taxAmount,
      delivery_latitude: booking.delivery_latitude ?? null,
      delivery_longitude: booking.delivery_longitude ?? null,
      customer_name: booking.customer_name ?? null,
      customer_company: booking.customer_company ?? null,
      customer_vat_number: booking.customer_vat_number ?? null,
      customer_phone: booking.customer_phone ?? null,
      customer_email: booking.customer_email ?? null,
      discount_code_id: quote.discountCodeId,
      discount_amount: quote.discountAmount,
      listing_name: booking.listing_name ?? null,
      will_collect: booking.will_collect ?? false,
      platform_fee_percentage: feePercentage,
      platform_fee_amount: Math.round(totalAmount * feePercentage) / 100,
    };

    const { data: inserted, error: insertError } = await admin
      .from("bookings")
      .insert(insertPayload)
      .select()
      .single();

    if (insertError) {
      return json({ error: insertError.message }, 400);
    }

    return json({ booking: inserted });
  } catch (error: any) {
    return json({ error: error.message || "Internal server error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
