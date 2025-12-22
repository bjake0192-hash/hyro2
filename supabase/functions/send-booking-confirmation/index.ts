import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { bookingId } = await req.json();

    if (!bookingId) {
      return new Response(
        JSON.stringify({ error: "Missing booking ID" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        *,
        total_amount,
        subtotal,
        tax_amount,
        customer_name,
        customer_email,
        customer_phone,
        payment_status,
        listing:listings(*, pickup_available, pickup_address),
        renter:profiles!bookings_renter_id_fkey(*),
        owner:profiles!bookings_owner_id_fkey(*)
      `)
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      throw new Error("Booking not found");
    }

    // Log booking data for debugging
    console.log('Booking data:', {
      id: booking.id,
      total_amount: booking.total_amount,
      subtotal: booking.subtotal,
      tax_amount: booking.tax_amount,
      payment_status: booking.payment_status
    });

    // Check if this is a manual booking (payment_status = 'manual')
    const isManualBooking = booking.payment_status === 'manual';

    const startDate = new Date(booking.start_date).toLocaleDateString("en-GB", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
    const endDate = new Date(booking.end_date).toLocaleDateString("en-GB", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.log("No RESEND_API_KEY found. Email functionality disabled.");
      return new Response(
        JSON.stringify({ success: true, message: "Email skipped - no API key configured" }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const emailsSent = [];

    // For manual bookings, send to customer_email instead of renter email
    if (isManualBooking && booking.customer_email) {
      const customerName = booking.customer_name || 'Customer';
      // Ensure total_amount is properly formatted - handle null/undefined cases
      const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
      const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
      const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;
      const finalTotal = totalAmount > 0 ? totalAmount : (subtotal + taxAmount);
      
      console.log('Manual booking email - total_amount:', booking.total_amount, 'subtotal:', booking.subtotal, 'tax_amount:', booking.tax_amount);
      console.log('Manual booking email - calculated values:', { totalAmount, subtotal, taxAmount, finalTotal });
      
      const baseUrl = Deno.env.get("SITE_URL") || "https://usehyro.com";
      const bookingUrl = `${baseUrl}/dashboard`;
      
      const customerEmailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            @media (prefers-color-scheme: dark) {
              .logo-img { filter: brightness(0) invert(1); }
            }
          </style>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://usehyro.com/logohyro.png" alt="Hyro Logo" class="logo-img" style="max-width: 200px; height: auto;" />
          </div>
          <h2 style="color: #2563eb;">Booking Confirmation</h2>
          <p>Dear ${customerName},</p>
          <p>Your booking has been confirmed! Here are the details:</p>
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">${booking.listing?.title || 'Equipment Rental'}</h3>
            <p><strong>Booking Period:</strong><br/>${startDate} to ${endDate}</p>
            ${booking.listing?.location ? `<p><strong>Location:</strong> ${booking.listing.location}</p>` : ''}
            ${booking.listing?.pickup_available && booking.listing?.pickup_address ? 
              `<p><strong>Pickup Address:</strong> ${booking.listing.pickup_address}</p>
               <p style="font-size: 14px; color: #059669; margin-top: 5px;"><strong>✓ Pickup Available:</strong> You can collect the equipment from the address above.</p>` : 
              `<p><strong>Delivery Address:</strong> ${booking.delivery_address || 'To be confirmed'}</p>`
            }
            ${booking.delivery_notes ? `<p><strong>Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
            <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;"/>
            ${booking.subtotal != null ? `<p><strong>Subtotal:</strong> £${subtotal.toFixed(2)}</p>` : ''}
            ${booking.tax_amount != null && taxAmount > 0 ? `<p><strong>Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
            <p style="font-size: 18px; font-weight: bold; color: #2563eb; margin-top: 10px;"><strong>Total Amount:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
          </div>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">Log In to Account</a>
            <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">View Booking</a>
          </div>
          <p>The equipment owner will contact you shortly to arrange delivery.</p>
          <p>If you have any questions, please contact the owner or our support team.</p>
          <p>Thank you for using Hyro!</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;"/>
          <p style="font-size: 12px; color: #666; text-align: center;">
            <a href="${baseUrl}/account/settings" style="color: #2563eb;">Manage Email Preferences</a> | 
            <a href="${baseUrl}" style="color: #2563eb;">Visit Hyro</a>
          </p>
        </body>
        </html>
      `;

      const customerResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "Hyro <noreply@usehyro.com>",
          to: [booking.customer_email],
          subject: `Booking Confirmation - ${booking.listing.title}`,
          html: customerEmailBody,
        }),
      });

      if (customerResponse.ok) {
        emailsSent.push("customer");
      }
    } else if (!isManualBooking && booking.renter?.email_booking_confirmations) {
      // For regular bookings, use renter email and preferences
      const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
      const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
      const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;
      const finalTotal = totalAmount > 0 ? totalAmount : (subtotal + taxAmount);
      
      console.log('Regular booking email - total_amount:', booking.total_amount, 'subtotal:', booking.subtotal, 'tax_amount:', booking.tax_amount);
      console.log('Regular booking email - calculated values:', { totalAmount, subtotal, taxAmount, finalTotal });
      
      const baseUrl = Deno.env.get("SITE_URL") || "https://usehyro.com";
      const bookingUrl = `${baseUrl}/dashboard`;
      
      const renterEmailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            @media (prefers-color-scheme: dark) {
              .logo-img { filter: brightness(0) invert(1); }
            }
          </style>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://usehyro.com/logohyro.png" alt="Hyro Logo" class="logo-img" style="max-width: 200px; height: auto;" />
          </div>
          <h2 style="color: #2563eb;">Booking Confirmation</h2>
          <p>Dear ${booking.renter.full_name},</p>
          <p>Your booking has been confirmed! Here are the details:</p>
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">${booking.listing.title}</h3>
            <p><strong>Booking Period:</strong><br/>${startDate} to ${endDate}</p>
            <p><strong>Location:</strong> ${booking.listing.location}</p>
            <p><strong>Delivery Address:</strong> ${booking.delivery_address}</p>
            ${booking.delivery_notes ? `<p><strong>Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
            <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;"/>
            <p><strong>Subtotal:</strong> £${subtotal.toFixed(2)}</p>
            ${taxAmount > 0 ? `<p><strong>Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
            <p style="font-size: 18px; font-weight: bold; color: #2563eb; margin-top: 10px;"><strong>Total Paid:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
          </div>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">Log In to Account</a>
            <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">View Booking</a>
          </div>
          <p>The equipment owner will contact you shortly to arrange delivery.</p>
          <p>If you have any questions, please contact the owner or our support team.</p>
          <p>Thank you for using Hyro!</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;"/>
          <p style="font-size: 12px; color: #666; text-align: center;">
            <a href="${baseUrl}/account/settings" style="color: #2563eb;">Manage Email Preferences</a> | 
            <a href="${baseUrl}" style="color: #2563eb;">Visit Hyro</a>
          </p>
        </body>
        </html>
      `;

      const renterResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "Hyro <noreply@usehyro.com>",
          to: [booking.renter.email],
          subject: `Booking Confirmation - ${booking.listing.title}`,
          html: renterEmailBody,
        }),
      });

      if (renterResponse.ok) {
        emailsSent.push("renter");
      }
    }

    if (booking.owner.email_booking_confirmations) {
      const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
      const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
      const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;
      const finalTotal = totalAmount > 0 ? totalAmount : (subtotal + taxAmount);
      
      console.log('Owner booking email - total_amount:', booking.total_amount, 'subtotal:', booking.subtotal, 'tax_amount:', booking.tax_amount);
      console.log('Owner booking email - calculated values:', { totalAmount, subtotal, taxAmount, finalTotal });
      
      const baseUrl = Deno.env.get("SITE_URL") || "https://usehyro.com";
      const bookingUrl = `${baseUrl}/dashboard`;
      
      const ownerEmailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            @media (prefers-color-scheme: dark) {
              .logo-img { filter: brightness(0) invert(1); }
            }
          </style>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://usehyro.com/logohyro.png" alt="Hyro Logo" class="logo-img" style="max-width: 200px; height: auto;" />
          </div>
          <h2 style="color: #2563eb;">New Booking Received</h2>
          <p>Dear ${booking.owner.full_name},</p>
          <p>Great news! You have received a new confirmed booking:</p>
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">${booking.listing.title}</h3>
            <p><strong>Customer:</strong> ${isManualBooking ? (booking.customer_name || 'Customer') : booking.renter.full_name}</p>
            <p><strong>Email:</strong> ${isManualBooking ? (booking.customer_email || 'N/A') : booking.renter.email}</p>
            ${(isManualBooking ? booking.customer_phone : booking.renter.phone) ? `<p><strong>Phone:</strong> ${isManualBooking ? booking.customer_phone : booking.renter.phone}</p>` : ""}
            <p><strong>Booking Period:</strong><br/>${startDate} to ${endDate}</p>
            <p><strong>Delivery Address:</strong> ${booking.delivery_address}</p>
            ${booking.delivery_notes ? `<p><strong>Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
            <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;"/>
            <p><strong>Subtotal:</strong> £${subtotal.toFixed(2)}</p>
            ${taxAmount > 0 ? `<p><strong>Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
            <p style="font-size: 18px; font-weight: bold; color: #2563eb; margin-top: 10px;"><strong>Payment Received:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
          </div>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">Log In to Account</a>
            <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: bold;">View Booking</a>
          </div>
          <p>Please contact the customer to arrange delivery and confirm the booking details.</p>
          <p>This booking has been confirmed and the calendar has been updated.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;"/>
          <p style="font-size: 12px; color: #666; text-align: center;">
            <a href="${baseUrl}/account/settings" style="color: #2563eb;">Manage Email Preferences</a> | 
            <a href="${baseUrl}" style="color: #2563eb;">Visit Hyro</a>
          </p>
        </body>
        </html>
      `;

      const ownerResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "Hyro <noreply@usehyro.com>",
          to: [booking.owner.email],
          subject: `New Booking - ${booking.listing.title}`,
          html: ownerEmailBody,
        }),
      });

      if (ownerResponse.ok) {
        emailsSent.push("owner");
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Confirmation emails processed",
        emailsSent,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Email sending error:", error);

    return new Response(
      JSON.stringify({ error: error.message || "Failed to send confirmation emails" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
