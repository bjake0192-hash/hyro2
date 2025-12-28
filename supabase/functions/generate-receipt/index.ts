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
      throw new Error("Booking ID is required");
    }

    // Fetch booking with all related data
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        *,
        listing:listings(title, daily_rate, location),
        vendor:profiles!bookings_owner_id_fkey(full_name, company_name, logo_url, email, phone),
        renter:profiles!bookings_renter_id_fkey(full_name, email, company_name, vat_number),
        discount_code:discount_codes(code, discount_percentage, discount_amount)
      `)
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      throw new Error("Booking not found");
    }

    const vendorName = booking.vendor.company_name || booking.vendor.full_name;
    const vendorLogo = booking.vendor.logo_url;
    const renterName = booking.renter?.full_name || booking.customer_name || 'Customer';
    const renterCompany = booking.renter?.company_name || booking.customer_company || null;
    const renterVat = booking.renter?.vat_number || booking.customer_vat_number || null;

    // Calculate dates
    const startDate = new Date(booking.start_date);
    const endDate = new Date(booking.end_date);
    const bookingDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Calculate amounts
    const subtotal = Number(booking.subtotal) || 0;
    const discountAmount = Number(booking.discount_amount) || 0;
    const taxAmount = Number(booking.tax_amount) || 0;
    const totalAmount = Number(booking.total_amount) || (subtotal - discountAmount + taxAmount);

    // Generate receipt number (using booking ID first 8 chars + timestamp)
    const receiptNumber = `RCP-${booking.id.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      max-width: 900px;
      margin: 0 auto;
      padding: 30px;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.6;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 4px solid #2563eb;
      padding-bottom: 25px;
      margin-bottom: 35px;
      background: linear-gradient(135deg, #f8fafc 0%, #ffffff 100%);
      padding: 25px 30px;
      border-radius: 8px 8px 0 0;
    }
    .logo-container {
      flex-shrink: 0;
      width: 150px;
    }
    .logo {
      max-width: 150px;
      max-height: 60px;
      height: auto;
    }
    .vendor-logo-container {
      flex-shrink: 0;
      width: 150px;
      text-align: right;
    }
    .vendor-logo {
      max-width: 150px;
      max-height: 60px;
      height: auto;
    }
    .header-center {
      flex: 1;
      text-align: center;
      padding: 0 20px;
    }
    .title {
      font-size: 32px;
      font-weight: 700;
      color: #1e293b;
      margin: 0;
      letter-spacing: -0.5px;
    }
    .receipt-number {
      font-size: 14px;
      color: #64748b;
      margin-top: 8px;
      font-weight: 500;
    }
    .section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 20px;
      font-weight: 700;
      color: #2563eb;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e2e8f0;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .section-title::before {
      content: '';
      width: 4px;
      height: 20px;
      background: #2563eb;
      border-radius: 2px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 15px;
      margin-bottom: 20px;
    }
    .info-item {
      padding: 15px;
      background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
    .info-label {
      font-size: 11px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
      font-weight: 600;
    }
    .info-value {
      font-size: 15px;
      font-weight: 600;
      color: #1e293b;
    }
    .pricing-table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    .pricing-table th {
      background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
      color: white;
      padding: 15px;
      text-align: left;
      font-weight: 600;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .pricing-table td {
      padding: 15px;
      border-bottom: 1px solid #e2e8f0;
    }
    .pricing-table tr:last-child td {
      border-bottom: none;
    }
    .pricing-table .amount {
      text-align: right;
      font-weight: 600;
    }
    .total-row {
      background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
      font-weight: 700;
      font-size: 18px;
    }
    .total-row td {
      padding: 20px 15px;
    }
    .footer {
      margin-top: 50px;
      padding-top: 25px;
      border-top: 3px solid #e2e8f0;
      text-align: center;
      background: linear-gradient(135deg, #f8fafc 0%, #ffffff 100%);
      padding: 25px;
      border-radius: 8px;
    }
    .footer-brand {
      font-size: 18px;
      font-weight: 700;
      color: #2563eb;
      margin-bottom: 10px;
    }
    .footer-contact {
      font-size: 13px;
      color: #64748b;
      margin: 5px 0;
    }
    .footer-contact a {
      color: #2563eb;
      text-decoration: none;
      font-weight: 500;
    }
    .footer-contact a:hover {
      text-decoration: underline;
    }
    .footer-date {
      font-size: 11px;
      color: #94a3b8;
      margin-top: 15px;
      font-style: italic;
    }
    .payment-status {
      display: inline-block;
      padding: 6px 12px;
      background: #10b981;
      color: white;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-left: 10px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo-container">
      <img src="https://usehyro.com/logohyro-removebg-preview.png" class="logo" alt="Hyro Logo" />
    </div>
    <div class="header-center">
      <div class="title">Receipt</div>
      <div class="receipt-number">Receipt #${receiptNumber}</div>
    </div>
    ${vendorLogo ? `<div class="vendor-logo-container">
      <img src="${vendorLogo}" class="vendor-logo" alt="${vendorName} Logo" />
    </div>` : '<div class="vendor-logo-container"></div>'}
  </div>

  <div class="section">
    <div class="section-title">Booking Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Item</div>
        <div class="info-value">${booking.listing.title}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Booking Period</div>
        <div class="info-value">${startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} - ${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Duration</div>
        <div class="info-value">${bookingDays} ${bookingDays === 1 ? 'day' : 'days'}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Payment Status</div>
        <div class="info-value">${booking.payment_status === 'paid' ? '<span class="payment-status">Paid</span>' : booking.payment_status || 'Pending'}</div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Billing Details</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Bill To</div>
        <div class="info-value">${renterName}${renterCompany ? `<br/><span style="font-size: 13px; color: #64748b;">${renterCompany}</span>` : ''}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Vendor</div>
        <div class="info-value">${vendorName}</div>
      </div>
      ${renterVat ? `<div class="info-item">
        <div class="info-label">VAT Number</div>
        <div class="info-value">${renterVat}</div>
      </div>` : ''}
      ${booking.delivery_address ? `<div class="info-item">
        <div class="info-label">Delivery Address</div>
        <div class="info-value">${booking.delivery_address}</div>
      </div>` : ''}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Pricing Breakdown</div>
    <table class="pricing-table">
      <thead>
        <tr>
          <th>Description</th>
          <th class="amount">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${booking.listing.title}<br/><span style="font-size: 12px; color: #64748b;">${bookingDays} ${bookingDays === 1 ? 'day' : 'days'} @ £${Number(booking.listing.daily_rate).toFixed(2)}/day (incl. VAT)</span></td>
          <td class="amount">£${subtotal.toFixed(2)}</td>
        </tr>
        ${discountAmount > 0 ? `<tr>
          <td>Discount${booking.discount_code ? ` (${booking.discount_code.code})` : ''}</td>
          <td class="amount" style="color: #10b981;">-£${discountAmount.toFixed(2)}</td>
        </tr>` : ''}
        ${taxAmount > 0 ? `<tr>
          <td>VAT (20% - included in price)</td>
          <td class="amount">£${taxAmount.toFixed(2)}</td>
        </tr>` : ''}
        <tr class="total-row">
          <td>Total Amount (incl. VAT)</td>
          <td class="amount">£${totalAmount.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="footer">
    <div class="footer-brand">Hyro</div>
    <div class="footer-contact">
      <strong>Support:</strong> <a href="mailto:support@usehyro.com">support@usehyro.com</a>
    </div>
    <div class="footer-contact">
      <strong>Website:</strong> <a href="https://usehyro.com">www.usehyro.com</a>
    </div>
    <div class="footer-date">
      Receipt generated on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
    </div>
  </div>
</body>
</html>
`;

    // Generate PDF using pdfshift.io (same as AAR)
    const pdfshiftApiKey = Deno.env.get("PDFSHIFT_API_KEY");
    if (!pdfshiftApiKey) {
      throw new Error("PDFSHIFT_API_KEY not configured");
    }

    const pdfshiftResponse = await fetch("https://api.pdfshift.io/v3/convert/pdf", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${btoa(`api:${pdfshiftApiKey}`)}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: html,
        format: "A4",
        margin: "20mm",
        landscape: false,
      }),
    });

    if (!pdfshiftResponse.ok) {
      const errorText = await pdfshiftResponse.text();
      console.error("PDFShift API error:", errorText);
      throw new Error(`PDFShift API error: ${pdfshiftResponse.status} ${pdfshiftResponse.statusText}`);
    }

    const pdfResponseData = await pdfshiftResponse.json();
    const pdfUrl = pdfResponseData.url;

    if (!pdfUrl) {
      throw new Error("PDFShift did not return a PDF URL");
    }

    console.log("PDF generated successfully, URL:", pdfUrl);
    console.log("PDF file size:", pdfResponseData.filesize, "bytes");

    // Fetch the actual PDF from the URL
    const pdfDownloadResponse = await fetch(pdfUrl);

    if (!pdfDownloadResponse.ok) {
      throw new Error(`Failed to download PDF from ${pdfUrl}: ${pdfDownloadResponse.status} ${pdfDownloadResponse.statusText}`);
    }

    const pdfContentType = pdfDownloadResponse.headers.get("content-type");
    console.log("PDF download content-type:", pdfContentType);

    if (!pdfContentType || !pdfContentType.includes("application/pdf")) {
      const responseText = await pdfDownloadResponse.text();
      console.error("Downloaded content is not a PDF. Content-type:", pdfContentType);
      console.error("Response preview:", responseText.substring(0, 500));
      throw new Error("Downloaded file is not a PDF");
    }

    // Get the PDF as ArrayBuffer and convert to Uint8Array
    const pdfArrayBuffer = await pdfDownloadResponse.arrayBuffer();
    const pdfUint8Array = new Uint8Array(pdfArrayBuffer);

    // Verify the PDF starts with the correct PDF header (%PDF)
    const pdfHeader = String.fromCharCode(...pdfUint8Array.slice(0, 4));
    if (pdfHeader !== "%PDF") {
      console.error("Invalid PDF header:", pdfHeader, "First 20 bytes:", Array.from(pdfUint8Array.slice(0, 20)));
      throw new Error("Downloaded file is not a valid PDF - missing PDF header");
    }

    console.log("PDF downloaded successfully, size:", pdfUint8Array.length, "bytes");

    const fileName = `receipts/${bookingId}/${Date.now()}.pdf`;

    // Upload to storage (use after-action-reports bucket or create receipts bucket)
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("after-action-reports")
      .upload(fileName, pdfUint8Array, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      if (uploadError.message?.includes("Bucket not found") || (uploadError as any).statusCode === 404) {
        throw new Error('Storage bucket "after-action-reports" not found. Please create it in Supabase Dashboard > Storage.');
      }
      throw uploadError;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("after-action-reports")
      .getPublicUrl(uploadData.path);

    // Save PDF to user_files for both vendor and renter/client
    const listingTitle = booking.listing.title;
    const receiptFileName = `Receipt - ${listingTitle}`;

    // Check if files already exist to prevent duplicates
    const { data: existingVendorFile } = await supabase
      .from("user_files")
      .select("id")
      .eq("user_id", booking.owner_id)
      .eq("related_booking_id", bookingId)
      .eq("file_type", "receipt")
      .single();

    const renterId = booking.renter_id || booking.owner_id; // For manual bookings, renter_id might be same as owner_id
    const { data: existingRenterFile } = await supabase
      .from("user_files")
      .select("id")
      .eq("user_id", renterId)
      .eq("related_booking_id", bookingId)
      .eq("file_type", "receipt")
      .single();

    // Insert for vendor (only if doesn't exist)
    if (!existingVendorFile) {
      const { error: vendorFileError } = await supabase
        .from("user_files")
        .insert({
          user_id: booking.owner_id,
          file_name: receiptFileName,
          file_url: publicUrl,
          file_type: "receipt",
          related_booking_id: bookingId,
          mime_type: "application/pdf",
        });

      if (vendorFileError) {
        console.error("Error saving vendor receipt file:", vendorFileError);
      } else {
        console.log("Vendor receipt file saved successfully");
      }
    }

    // Insert for renter/client (only if doesn't exist and different from vendor)
    if (!existingRenterFile && renterId !== booking.owner_id) {
      const { error: renterFileError } = await supabase
        .from("user_files")
        .insert({
          user_id: renterId,
          file_name: receiptFileName,
          file_url: publicUrl,
          file_type: "receipt",
          related_booking_id: bookingId,
          mime_type: "application/pdf",
        });

      if (renterFileError) {
        console.error("Error saving renter receipt file:", renterFileError);
      } else {
        console.log("Renter receipt file saved successfully");
      }
    }

    // Call send-receipt-email function
    try {
      const { data: emailData, error: emailError } = await supabase.functions.invoke("send-receipt-email", {
        body: {
          bookingId: bookingId,
          pdfUrl: publicUrl,
        },
      });
      
      if (emailError) {
        console.error('Error sending receipt email:', emailError);
        // Don't throw - PDF generation succeeded, email failure shouldn't fail the whole operation
      } else {
        console.log('Receipt email sent successfully');
      }
    } catch (emailErr: any) {
      console.error('Failed to invoke receipt email function:', emailErr);
      // Don't throw - continue with success response
    }

    return new Response(
      JSON.stringify({ success: true, pdfUrl: publicUrl }),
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

