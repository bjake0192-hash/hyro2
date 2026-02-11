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

    // Retry logic: Sometimes the booking might not be immediately available after creation
    let booking = null;
    let bookingError = null;
    const maxRetries = 3;
    const retryDelay = 1000; // 1 second

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const { data, error } = await supabase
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
          will_collect,
          delivery_address,
          delivery_notes,
          listing:listings(*, pickup_available, pickup_address, owner_id, daily_rate),
          owner:profiles!bookings_owner_id_fkey(business_address, full_name, email, email_booking_confirmations),
          renter:profiles!bookings_renter_id_fkey(email, full_name, phone, email_booking_confirmations)
        `)
        .eq("id", bookingId)
        .single();

      if (!error && data) {
        booking = data;
        bookingError = null;
        break;
      } else {
        bookingError = error;
        if (attempt < maxRetries - 1) {
          console.log(`Booking not found on attempt ${attempt + 1}, retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
      }
    }

    if (bookingError || !booking) {
      console.error('Booking fetch error:', bookingError);
      console.error('Booking ID:', bookingId);
      throw new Error(`Booking not found: ${bookingError?.message || 'No booking data returned'}`);
    }

    // Log booking data for debugging
    console.log('Booking data:', {
      id: booking.id,
      total_amount: booking.total_amount,
      subtotal: booking.subtotal,
      tax_amount: booking.tax_amount,
      payment_status: booking.payment_status,
      isManualBooking: booking.payment_status === 'manual',
      customer_email: booking.customer_email,
      renter_email: booking.renter?.email,
      renter_email_booking_confirmations: booking.renter?.email_booking_confirmations,
      owner_email: booking.owner?.email,
      owner_email_booking_confirmations: booking.owner?.email_booking_confirmations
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
    console.log(`[Email Logic] isManualBooking: ${isManualBooking}, customer_email: ${booking.customer_email}`);
    if (isManualBooking && booking.customer_email) {
      console.log('[Email Logic] Sending manual booking email to customer');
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
      
      // Generate plain text version
      const customerPlainText = `Booking Confirmation

Dear ${customerName},

Your booking has been confirmed! Here are the details:

${booking.listing?.title || 'Equipment Rental'}
Booking Period: ${startDate} to ${endDate}
${booking.listing?.location ? `Location: ${booking.listing.location}\n` : ''}${booking.listing?.pickup_available && booking.listing?.pickup_address ? 
  `Pickup Address: ${booking.listing.pickup_address}\n✓ Pickup Available: You can collect the equipment from the address above.\n` : 
  `Delivery Address: ${booking.delivery_address || 'To be confirmed'}\n`
}${booking.delivery_notes ? `Delivery Notes: ${booking.delivery_notes}\n` : ""}
Subtotal: £${subtotal.toFixed(2)}
${taxAmount > 0 ? `Tax (20%): £${taxAmount.toFixed(2)}\n` : ''}Total Amount: £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}

Log In to Account: ${baseUrl}/login
View Booking: ${bookingUrl}

The equipment owner will contact you shortly to arrange delivery.
If you have any questions, please contact the owner or our support team.

Thank you for using Hyro!

Manage Email Preferences: ${baseUrl}/account/settings
Visit Hyro: ${baseUrl}`;
      
      const customerEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Booking Confirmation</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f8fafc;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="padding: 40px 20px; text-align: center;">
        <table role="presentation" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Logo -->
          <tr>
            <td style="padding: 30px 40px 20px 40px; text-align: center;">
              <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" style="max-width: 200px; height: auto; display: block; margin: 0 auto;" />
            </td>
          </tr>
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); padding: 30px 40px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 700;">Booking Confirmation</h1>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding: 40px 40px 30px 40px;">
              <p style="color: #1e293b; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">Dear ${customerName},</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">Your booking has been confirmed! Here are the details:</p>
              
              <div style="background-color: #f8fafc; padding: 25px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
                <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 20px; font-weight: 600;">${booking.listing?.title || 'Equipment Rental'}</h3>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Booking Period:</strong><br/>${startDate} to ${endDate}</p>
                ${booking.listing?.location ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Location:</strong> ${booking.listing.location}</p>` : ''}
                ${booking.will_collect ? 
                  `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Collection Address:</strong> ${booking.listing?.pickup_address || booking.owner?.business_address || 'Please contact the vendor for collection details'}</p>
                   <p style="font-size: 14px; color: #059669; margin-top: 10px; font-weight: 600;">✓ Collection: You will collect the equipment from the address above.</p>` :
                  (booking.listing?.pickup_available && booking.listing?.pickup_address && !booking.delivery_address ? 
                    `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Pickup Address:</strong> ${booking.listing.pickup_address}</p>
                     <p style="font-size: 14px; color: #059669; margin-top: 10px; font-weight: 600;">✓ Pickup Available: You can collect the equipment from the address above.</p>` : 
                    `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Address:</strong> ${booking.delivery_address || 'To be confirmed'}</p>`
                  )
                }
                ${booking.delivery_notes ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
                <hr style="margin: 20px 0; border: none; border-top: 1px solid #e2e8f0;"/>
                ${booking.subtotal != null ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Subtotal:</strong> £${subtotal.toFixed(2)}</p>` : ''}
                ${booking.tax_amount != null && taxAmount > 0 ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
                <p style="font-size: 20px; font-weight: 700; color: #2563eb; margin-top: 15px;"><strong>Total Amount:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
              </div>
              
              <table role="presentation" style="width: 100%; margin: 30px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">Log In to Account</a>
                    <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">View Booking</a>
                  </td>
                </tr>
              </table>
              
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 30px 0 0 0;">The equipment owner will contact you shortly to arrange delivery.</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 15px 0 0 0;">If you have any questions, please contact the owner or our support team.</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 15px 0 0 0;">Thank you for using Hyro!</p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 30px 40px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">
                <a href="${baseUrl}/account/settings" style="color: #2563eb; text-decoration: none; font-weight: 600;">Manage Email Preferences</a> | 
                <a href="${baseUrl}" style="color: #2563eb; text-decoration: none;">Visit Hyro</a>
              </p>
              <p style="color: #94a3b8; font-size: 12px; margin: 10px 0 0 0;">
                This is an automated email. Please do not reply directly to this message.<br>
                © ${new Date().getFullYear()} Hyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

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
          text: customerPlainText,
        }),
      });

      const customerResponseData = await customerResponse.json().catch(() => null);
      console.log(`[Email Result] Customer email response: ${customerResponse.status}`, customerResponseData);
      
      if (customerResponse.ok) {
        emailsSent.push("customer");
        console.log('[Email Result] Customer email sent successfully');
      } else {
        const errorText = await customerResponse.text();
        console.error('Failed to send customer email:', customerResponse.status, errorText);
      }
    } else if (!isManualBooking && booking.renter?.email) {
      // For regular bookings, use renter email and preferences
      // Only skip if email_booking_confirmations is explicitly false
      const shouldSendEmail = booking.renter.email_booking_confirmations !== false;
      
      console.log(`[Email Logic] Regular booking - renter email: ${booking.renter.email}, shouldSendEmail: ${shouldSendEmail}, email_booking_confirmations: ${booking.renter.email_booking_confirmations}`);
      
      if (!shouldSendEmail) {
        console.log('Skipping renter email - email_booking_confirmations is false');
      } else {
        console.log('[Email Logic] Sending regular booking email to renter');
      const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
      const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
      const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;
      const finalTotal = totalAmount > 0 ? totalAmount : (subtotal + taxAmount);
      
      console.log('Regular booking email - total_amount:', booking.total_amount, 'subtotal:', booking.subtotal, 'tax_amount:', booking.tax_amount);
      console.log('Regular booking email - calculated values:', { totalAmount, subtotal, taxAmount, finalTotal });
      
      const baseUrl = Deno.env.get("SITE_URL") || "https://usehyro.com";
      const bookingUrl = `${baseUrl}/dashboard`;
      
      // Generate plain text version
      const renterPlainText = `Booking Confirmation

Dear ${booking.renter.full_name},

Your booking has been confirmed! Here are the details:

${booking.listing.title}
Booking Period: ${startDate} to ${endDate}
Location: ${booking.listing.location}
Delivery Address: ${booking.delivery_address}
${booking.delivery_notes ? `Delivery Notes: ${booking.delivery_notes}\n` : ""}
Subtotal: £${subtotal.toFixed(2)}
${taxAmount > 0 ? `Tax (20%): £${taxAmount.toFixed(2)}\n` : ''}Total Paid: £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}

Log In to Account: ${baseUrl}/login
View Booking: ${bookingUrl}

The equipment owner will contact you shortly to arrange delivery.
If you have any questions, please contact the owner or our support team.

Thank you for using Hyro!

Manage Email Preferences: ${baseUrl}/account/settings
Visit Hyro: ${baseUrl}`;
      
      const renterEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Booking Confirmation</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f8fafc;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="padding: 40px 20px; text-align: center;">
        <table role="presentation" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Logo -->
          <tr>
            <td style="padding: 30px 40px 20px 40px; text-align: center;">
              <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" style="max-width: 200px; height: auto; display: block; margin: 0 auto;" />
            </td>
          </tr>
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); padding: 30px 40px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 700;">Booking Confirmation</h1>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding: 40px 40px 30px 40px;">
              <p style="color: #1e293b; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">Dear ${booking.renter.full_name},</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">Your booking has been confirmed! Here are the details:</p>
              
              <div style="background-color: #f8fafc; padding: 25px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
                <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 20px; font-weight: 600;">${booking.listing.title}</h3>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Booking Period:</strong><br/>${startDate} to ${endDate}</p>
                ${booking.listing.location ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Location:</strong> ${booking.listing.location}</p>` : ''}
                ${booking.will_collect ? 
                  `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Collection Address:</strong> ${booking.listing?.pickup_address || booking.owner?.business_address || 'Please contact the vendor for collection details'}</p>
                   <p style="font-size: 14px; color: #059669; margin-top: 10px; font-weight: 600;">✓ Collection: You will collect the equipment from the address above.</p>` :
                  `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Address:</strong> ${booking.delivery_address || 'To be confirmed'}</p>`
                }
                ${booking.delivery_notes && !booking.will_collect ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
                <hr style="margin: 20px 0; border: none; border-top: 1px solid #e2e8f0;"/>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Subtotal:</strong> £${subtotal.toFixed(2)}</p>
                ${taxAmount > 0 ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
                <p style="font-size: 20px; font-weight: 700; color: #2563eb; margin-top: 15px;"><strong>Total Paid:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
              </div>
              
              <table role="presentation" style="width: 100%; margin: 30px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">Log In to Account</a>
                    <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">View Booking</a>
                  </td>
                </tr>
              </table>
              
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 30px 0 0 0;">The equipment owner will contact you shortly to arrange delivery.</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 15px 0 0 0;">If you have any questions, please contact the owner or our support team.</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 15px 0 0 0;">Thank you for using Hyro!</p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 30px 40px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">
                <a href="${baseUrl}/account/settings" style="color: #2563eb; text-decoration: none; font-weight: 600;">Manage Email Preferences</a> | 
                <a href="${baseUrl}" style="color: #2563eb; text-decoration: none;">Visit Hyro</a>
              </p>
              <p style="color: #94a3b8; font-size: 12px; margin: 10px 0 0 0;">
                This is an automated email. Please do not reply directly to this message.<br>
                © ${new Date().getFullYear()} Hyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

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
          text: renterPlainText,
        }),
      });

      const renterResponseData = await renterResponse.json().catch(() => null);
      console.log(`[Email Result] Renter email response: ${renterResponse.status}`, renterResponseData);
      
      if (renterResponse.ok) {
        emailsSent.push("renter");
        console.log('[Email Result] Renter email sent successfully');
      } else {
        const errorText = await renterResponse.text();
        console.error('Failed to send renter email:', renterResponse.status, errorText);
      }
      }
    } else if (!isManualBooking) {
      console.log('Skipping renter email - no renter email or renter not found');
    }

    // Send owner email if email_booking_confirmations is not explicitly false
    console.log(`[Email Logic] Owner email check - email: ${booking.owner?.email}, email_booking_confirmations: ${booking.owner?.email_booking_confirmations}`);
    if (booking.owner?.email && booking.owner.email_booking_confirmations !== false) {
      console.log('[Email Logic] Sending owner notification email');
      const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
      const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
      const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;
      const finalTotal = totalAmount > 0 ? totalAmount : (subtotal + taxAmount);
      
      console.log('Owner booking email - total_amount:', booking.total_amount, 'subtotal:', booking.subtotal, 'tax_amount:', booking.tax_amount);
      console.log('Owner booking email - calculated values:', { totalAmount, subtotal, taxAmount, finalTotal });
      
      const baseUrl = Deno.env.get("SITE_URL") || "https://usehyro.com";
      const bookingUrl = `${baseUrl}/dashboard`;
      
      // Generate plain text version
      const ownerPlainText = `New Booking Received

Dear ${booking.owner.full_name},

Great news! You have received a new confirmed booking:

${booking.listing.title}
Customer: ${isManualBooking ? (booking.customer_name || 'Customer') : booking.renter.full_name}
Email: ${isManualBooking ? (booking.customer_email || 'N/A') : booking.renter.email}
${(isManualBooking ? booking.customer_phone : booking.renter.phone) ? `Phone: ${isManualBooking ? booking.customer_phone : booking.renter.phone}\n` : ""}Booking Period: ${startDate} to ${endDate}
${booking.will_collect ? 
  `Collection Address: ${booking.listing?.pickup_address || booking.owner?.business_address || 'Please contact the vendor for collection details'}\n✓ Collection: You will collect the equipment from the address above.\n` :
  `Delivery Address: ${booking.delivery_address || 'To be confirmed'}\n`
}
${booking.delivery_notes && !booking.will_collect ? `Delivery Notes: ${booking.delivery_notes}\n` : ""}
Subtotal: £${subtotal.toFixed(2)}
${taxAmount > 0 ? `Tax (20%): £${taxAmount.toFixed(2)}\n` : ''}Payment Received: £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}

Log In to Account: ${baseUrl}/login
View Booking: ${bookingUrl}

Please contact the customer to arrange delivery and confirm the booking details.
This booking has been confirmed and the calendar has been updated.

Manage Email Preferences: ${baseUrl}/account/settings
Visit Hyro: ${baseUrl}`;
      
      const ownerEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>New Booking Received</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f8fafc;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="padding: 40px 20px; text-align: center;">
        <table role="presentation" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Logo -->
          <tr>
            <td style="padding: 30px 40px 20px 40px; text-align: center;">
              <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" style="max-width: 200px; height: auto; display: block; margin: 0 auto;" />
            </td>
          </tr>
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); padding: 30px 40px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 700;">New Booking Received</h1>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding: 40px 40px 30px 40px;">
              <p style="color: #1e293b; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">Dear ${booking.owner.full_name},</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">Great news! You have received a new confirmed booking:</p>
              
              <div style="background-color: #f8fafc; padding: 25px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
                <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 20px; font-weight: 600;">${booking.listing.title}</h3>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Customer:</strong> ${isManualBooking ? (booking.customer_name || 'Customer') : booking.renter.full_name}</p>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Email:</strong> ${isManualBooking ? (booking.customer_email || 'N/A') : booking.renter.email}</p>
                ${(isManualBooking ? booking.customer_phone : booking.renter.phone) ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Phone:</strong> ${isManualBooking ? booking.customer_phone : booking.renter.phone}</p>` : ""}
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Booking Period:</strong><br/>${startDate} to ${endDate}</p>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Address:</strong> ${booking.delivery_address}</p>
                ${booking.delivery_notes ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Delivery Notes:</strong> ${booking.delivery_notes}</p>` : ""}
                <hr style="margin: 20px 0; border: none; border-top: 1px solid #e2e8f0;"/>
                <p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Subtotal:</strong> £${subtotal.toFixed(2)}</p>
                ${taxAmount > 0 ? `<p style="color: #475569; margin: 10px 0; font-size: 15px; line-height: 1.6;"><strong style="color: #1e293b;">Tax (20%):</strong> £${taxAmount.toFixed(2)}</p>` : ''}
                <p style="font-size: 20px; font-weight: 700; color: #2563eb; margin-top: 15px;"><strong>Payment Received:</strong> £${finalTotal > 0 ? finalTotal.toFixed(2) : (booking.listing?.daily_rate ? (Number(booking.listing.daily_rate) * Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / (1000 * 60 * 60 * 24))).toFixed(2) : '0.00')}</p>
              </div>
              
              <table role="presentation" style="width: 100%; margin: 30px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${baseUrl}/login" style="display: inline-block; background-color: #2563eb; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">Log In to Account</a>
                    <a href="${bookingUrl}" style="display: inline-block; background-color: #059669; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 5px; font-weight: 600; font-size: 15px;">View Booking</a>
                  </td>
                </tr>
              </table>
              
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 30px 0 0 0;">Please contact the customer to arrange delivery and confirm the booking details.</p>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 15px 0 0 0;">This booking has been confirmed and the calendar has been updated.</p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 30px 40px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">
                <a href="${baseUrl}/account/settings" style="color: #2563eb; text-decoration: none; font-weight: 600;">Manage Email Preferences</a> | 
                <a href="${baseUrl}" style="color: #2563eb; text-decoration: none;">Visit Hyro</a>
              </p>
              <p style="color: #94a3b8; font-size: 12px; margin: 10px 0 0 0;">
                This is an automated email. Please do not reply directly to this message.<br>
                © ${new Date().getFullYear()} Hyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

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
          text: ownerPlainText,
        }),
      });

      const ownerResponseData = await ownerResponse.json().catch(() => null);
      console.log(`[Email Result] Owner email response: ${ownerResponse.status}`, ownerResponseData);
      
      if (ownerResponse.ok) {
        emailsSent.push("owner");
        console.log('[Email Result] Owner email sent successfully');
      } else {
        const errorText = await ownerResponse.text();
        console.error('Failed to send owner email:', ownerResponse.status, errorText);
      }
    } else {
      console.log('Skipping owner email - email_booking_confirmations is false or owner email not found');
    }

    console.log(`[Email Summary] Emails sent: ${emailsSent.join(', ') || 'none'}`);
    
    return new Response(
      JSON.stringify({
        success: true,
        message: "Confirmation emails processed",
        emailsSent,
        bookingId,
        isManualBooking,
        renterEmail: booking.renter?.email,
        ownerEmail: booking.owner?.email,
        customerEmail: booking.customer_email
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
