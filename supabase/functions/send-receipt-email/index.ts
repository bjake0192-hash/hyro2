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

    const { bookingId, pdfUrl } = await req.json();

    if (!bookingId || !pdfUrl) {
      throw new Error("Booking ID and PDF URL are required");
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        *,
        listing:listings(title),
        vendor:profiles!bookings_owner_id_fkey(full_name, company_name, email),
        renter:profiles!bookings_renter_id_fkey(full_name, email),
        customer_name,
        customer_email,
        customer_phone,
        payment_status,
        total_amount,
        subtotal,
        tax_amount
      `)
      .eq("id", bookingId)
      .single();

    if (bookingError) throw bookingError;

    // Check if this is a manual booking
    const isManualBooking = booking.payment_status === "manual";
    const customerEmail = booking.customer_email;
    const customerName = booking.customer_name || booking.renter?.full_name || "Customer";

    // For manual bookings, always send to customer_email
    // For regular bookings, send to renter email
    if (isManualBooking && !customerEmail) {
      return new Response(
        JSON.stringify({ success: true, message: "Email skipped - no customer email for manual booking" }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Helper function to mask Supabase URLs
    const maskSupabaseUrl = (url: string): string => {
      if (!url) return url;
      // Replace Supabase storage URLs
      const storagePattern = /https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/([^/]+)\/(.+)/;
      if (storagePattern.test(url)) {
        return url.replace(storagePattern, 'https://usehyro.com/api/storage/$1/$2');
      }
      // Replace Supabase function URLs
      const functionPattern = /https:\/\/[^/]+\.supabase\.co\/functions\/v1\/(.+)/;
      if (functionPattern.test(url)) {
        return url.replace(functionPattern, 'https://usehyro.com/api/functions/$1');
      }
      return url;
    };

    const vendorName = booking.vendor.company_name || booking.vendor.full_name;
    const recipientName = isManualBooking ? customerName : (booking.renter?.full_name || "Customer");
    const recipientEmail = isManualBooking ? customerEmail : booking.renter?.email;

    if (!recipientEmail) {
      return new Response(
        JSON.stringify({ success: true, message: "Email skipped - no recipient email" }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Format amounts
    const totalAmount = booking.total_amount != null ? Number(booking.total_amount) : 0;
    const subtotal = booking.subtotal != null ? Number(booking.subtotal) : totalAmount;
    const taxAmount = booking.tax_amount != null ? Number(booking.tax_amount) : 0;

    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="text-align: center; margin-bottom: 30px; padding: 20px 0;">
          <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" style="max-width: 200px; height: auto;" />
        </div>
        <div style="background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Hyro</h1>
          <p style="color: rgba(255, 255, 255, 0.9); margin: 10px 0 0; font-size: 16px;">Receipt</p>
        </div>
        
        <div style="padding: 30px; background: #ffffff;">
          <h2 style="color: #1e293b; margin-top: 0;">Dear ${recipientName},</h2>
          
          <p style="color: #475569; line-height: 1.6;">
            Thank you for your booking with <strong>Hyro</strong>. Your receipt for <strong>${booking.listing.title}</strong> from ${vendorName} is now available.
          </p>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
            <p style="margin: 0; color: #1e293b;"><strong>Booking:</strong> ${booking.listing.title}</p>
            <p style="margin: 10px 0 0; color: #1e293b;"><strong>Total Amount:</strong> £${totalAmount.toFixed(2)}</p>
            ${subtotal > 0 ? `<p style="margin: 5px 0 0; color: #64748b; font-size: 14px;">Subtotal: £${subtotal.toFixed(2)}</p>` : ''}
            ${taxAmount > 0 ? `<p style="margin: 5px 0 0; color: #64748b; font-size: 14px;">VAT: £${taxAmount.toFixed(2)}</p>` : ''}
          </div>
          
          <p style="color: #475569; line-height: 1.6;">
            Your receipt has been saved to your account and is available in the "My Files" section of your dashboard.
          </p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${maskSupabaseUrl(pdfUrl)}" 
               style="display: inline-block; padding: 12px 30px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 10px;">
              Download Receipt PDF
            </a>
          </div>
          
          <p style="color: #475569; line-height: 1.6;">
            If you have any questions about this receipt, please contact ${vendorName} or our support team.
          </p>
          
          <p style="color: #475569; line-height: 1.6; margin-top: 30px;">
            Thank you for using <strong>Hyro</strong>!
          </p>
        </div>
        
        <div style="background: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; margin-top: 30px;">
          <p style="color: #64748b; font-size: 12px; margin: 5px 0;">
            <strong>Hyro Support:</strong> <a href="mailto:support@usehyro.com" style="color: #2563eb;">support@usehyro.com</a>
          </p>
          <p style="color: #64748b; font-size: 12px; margin: 5px 0;">
            <strong>Website:</strong> <a href="https://usehyro.com" style="color: #2563eb;">www.usehyro.com</a>
          </p>
        </div>
      </div>
    `;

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

    // Download PDF to attach
    const pdfResponse = await fetch(pdfUrl);
    if (!pdfResponse.ok) {
      throw new Error(`Failed to download PDF: ${pdfResponse.status}`);
    }
    const pdfBuffer = await pdfResponse.arrayBuffer();

    // Send email with PDF attachment
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Hyro <noreply@usehyro.com>",
        to: [recipientEmail],
        subject: `Receipt - ${booking.listing.title}`,
        html: emailBody,
        attachments: [
          {
            filename: `receipt-${bookingId}.pdf`,
            content: btoa(String.fromCharCode(...new Uint8Array(pdfBuffer))),
          },
        ],
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      console.error("Resend API error:", errorText);
      throw new Error(`Failed to send email: ${emailResponse.status} ${errorText}`);
    }

    const emailData = await emailResponse.json();
    console.log("Receipt email sent successfully:", emailData);

    return new Response(
      JSON.stringify({ success: true, message: "Receipt email sent successfully" }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
});

