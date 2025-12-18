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

    const { reportId, pdfUrl } = await req.json();

    if (!reportId || !pdfUrl) {
      throw new Error("Report ID and PDF URL are required");
    }

    const { data: report, error: reportError } = await supabase
      .from("after_action_reports")
      .select(`
        *,
        listing:listings(title),
        vendor:profiles!after_action_reports_vendor_id_fkey(full_name, company_name, email),
        renter:profiles!after_action_reports_renter_id_fkey(full_name, email, email_after_action_reports),
        booking:bookings!after_action_reports_booking_id_fkey(
          payment_status, 
          customer_email, 
          customer_name,
          total_amount,
          subtotal,
          tax_amount,
          start_date,
          end_date
        )
      `)
      .eq("id", reportId)
      .single();

    if (reportError) throw reportError;

    // Check if this is a manual booking
    const isManualBooking = report.booking?.payment_status === 'manual';
    const customerEmail = report.booking?.customer_email;
    const customerName = report.booking?.customer_name || report.renter?.full_name || 'Customer';

    // For manual bookings, always send to customer_email (no preference check needed)
    // For regular bookings, check renter email preferences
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

    if (!isManualBooking && !report.renter?.email_after_action_reports) {
      return new Response(
        JSON.stringify({ success: true, message: "Email skipped - user preference disabled" }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const vendorName = report.vendor.company_name || report.vendor.full_name;
    const recipientName = isManualBooking ? customerName : (report.renter?.full_name || 'Customer');
    const recipientEmail = isManualBooking ? customerEmail : report.renter?.email;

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

    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="text-align: center; margin-bottom: 30px; padding: 20px 0;">
          <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" style="max-width: 200px; height: auto;" />
        </div>
        <div style="background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Hyro</h1>
          <p style="color: rgba(255, 255, 255, 0.9); margin: 10px 0 0; font-size: 16px;">After-Action Report</p>
        </div>
        
        <div style="padding: 30px; background: #ffffff;">
          <h2 style="color: #1e293b; margin-top: 0;">Dear ${recipientName},</h2>
          
          <p style="color: #475569; line-height: 1.6;">
            Thank you for using <strong>Hyro</strong> to rent <strong>${report.listing.title}</strong> from ${vendorName}.
          </p>
          
          <p style="color: #475569; line-height: 1.6;">
            Your after-action report is now ready. This comprehensive report includes:
          </p>
          
          <ul style="color: #475569; line-height: 1.8; padding-left: 20px;">
            <li>Photos of the item at collection</li>
            <li>Condition assessment and damage documentation</li>
            <li>Collection time and inspector details</li>
            <li>Complete booking summary</li>
          </ul>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
            <p style="margin: 0; color: #1e293b;"><strong>Collection Time:</strong> ${new Date(report.collection_time).toLocaleString('en-GB')}</p>
            <p style="margin: 10px 0 0; color: #1e293b;"><strong>Inspector:</strong> ${report.inspector_name}</p>
            <p style="margin: 10px 0 0; color: #1e293b;"><strong>Item:</strong> ${report.listing.title}</p>
            ${report.booking?.start_date && report.booking?.end_date ? `
              <p style="margin: 10px 0 0; color: #1e293b;">
                <strong>Rental Period:</strong> ${new Date(report.booking.start_date).toLocaleDateString('en-GB')} to ${new Date(report.booking.end_date).toLocaleDateString('en-GB')}
              </p>
            ` : ''}
            ${report.booking?.total_amount ? `
              <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
                ${report.booking.subtotal ? `<p style="margin: 5px 0; color: #1e293b;"><strong>Subtotal:</strong> £${Number(report.booking.subtotal || 0).toFixed(2)}</p>` : ''}
                ${report.booking.tax_amount ? `<p style="margin: 5px 0; color: #1e293b;"><strong>Tax (20%):</strong> £${Number(report.booking.tax_amount || 0).toFixed(2)}</p>` : ''}
                <p style="margin: 5px 0; color: #2563eb; font-size: 16px; font-weight: 700;"><strong>Total Amount:</strong> £${Number(report.booking.total_amount || 0).toFixed(2)}</p>
              </div>
            ` : ''}
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${pdfUrl}" style="display: inline-block; background: #2563eb; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">Download Your After-Action Report</a>
          </div>
          
          <p style="color: #475569; line-height: 1.6;">
            This report has been automatically saved to your Hyro account under "My Files" for your records.
          </p>
          
          <p style="color: #475569; line-height: 1.6;">
            If you have any questions or concerns about this report, please don't hesitate to contact us through your Hyro dashboard.
          </p>
          
          <p style="color: #475569; line-height: 1.6; margin-top: 30px;">
            Best regards,<br>
            <strong>The Hyro Team</strong><br>
            <span style="color: #64748b; font-size: 14px;">on behalf of ${vendorName}</span>
          </p>
        </div>
        
        <div style="background: #f1f5f9; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0;">
          <p style="color: #64748b; font-size: 12px; margin: 0;">
            This is an automated email from Hyro. Please do not reply directly to this message.<br>
            <a href="https://usehyro.com" style="color: #2563eb; text-decoration: none;">Visit Hyro</a>
          </p>
        </div>
      </div>
    `;

    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      console.log('No RESEND_API_KEY found. Email functionality disabled.');
      return new Response(
        JSON.stringify({ success: true, message: 'Email skipped - no API key configured' }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        },
      );
    }

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: 'Hyro <noreply@usehyro.com>',
        to: [recipientEmail],
        subject: `Your After-Action Report from Hyro - ${report.listing.title}`,
        html: emailBody,
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      console.error('Email sending failed:', errorText);
      throw new Error('Failed to send email');
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Email sent successfully' }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      },
    );
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      },
    );
  }
});
