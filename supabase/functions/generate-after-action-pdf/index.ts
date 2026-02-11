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

    const { data: report, error: reportError } = await supabase
      .from("after_action_reports")
      .select(`
        *,
        listing:listings(title),
        vendor:profiles!after_action_reports_vendor_id_fkey(full_name, company_name, logo_url, email),
        renter:profiles!after_action_reports_renter_id_fkey(full_name, email)
      `)
      .eq("booking_id", bookingId)
      .single();

    if (reportError) throw reportError;

    const vendorName = report.vendor.company_name || report.vendor.full_name;
    const vendorLogo = report.vendor.logo_url;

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
    .listing-name {
      font-size: 16px;
      color: #64748b;
      margin-top: 8px;
      font-weight: 500;
    }
    .vendor-info {
      flex-shrink: 0;
      width: 180px;
      text-align: right;
      font-size: 14px;
      color: #475569;
    }
    .vendor-name {
      font-weight: 600;
      color: #1e293b;
      margin-bottom: 4px;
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
      transition: all 0.2s;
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
    .damage-box {
      padding: 20px;
      background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
      border-left: 5px solid #ef4444;
      border-radius: 8px;
      margin-top: 15px;
      box-shadow: 0 2px 4px rgba(239, 68, 68, 0.1);
    }
    .damage-text {
      color: #991b1b;
      line-height: 1.7;
      font-size: 14px;
    }
    .photos-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 15px;
    }
    .photo {
      width: 100%;
      aspect-ratio: 1;
      object-fit: cover;
      border-radius: 8px;
      border: 2px solid #e2e8f0;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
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
    .badge {
      display: inline-block;
      padding: 4px 12px;
      background: #2563eb;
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
      <div class="title">After-Action Report</div>
      <div class="listing-name">${report.listing.title}</div>
    </div>
    <div class="vendor-logo-container">
      ${vendorLogo ? `
        <img src="${vendorLogo}" class="vendor-logo" alt="${vendorName}" />
        <div style="font-size: 11px; color: #94a3b8; margin-top: 5px; text-align: center;">${vendorName}</div>
      ` : `
        <div class="vendor-info">
          <div class="vendor-name">${vendorName}</div>
          <div style="font-size: 12px; color: #94a3b8;">Equipment Provider</div>
        </div>
      `}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Report Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Customer Name</div>
        <div class="info-value">${report.renter.full_name}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Collection Time</div>
        <div class="info-value">${new Date(report.collection_time).toLocaleString('en-GB')}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Inspector Name</div>
        <div class="info-value">${report.inspector_name}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Report Date</div>
        <div class="info-value">${new Date(report.created_at).toLocaleString('en-GB')}</div>
      </div>
    </div>
  </div>

  ${report.damage_description ? `
  <div class="section">
    <div class="section-title">Damage Description <span class="badge">Important</span></div>
    <div class="damage-box">
      <div class="damage-text">${report.damage_description}</div>
    </div>
  </div>
  ` : ''}

  <div class="section">
    <div class="section-title">Photos (${report.photos?.length || 0})</div>
    <div class="photos-grid">
      ${report.photos?.map((photo: string) => `<img src="${photo}" class="photo" alt="Report photo">`).join('') || ''}
    </div>
  </div>

  <div class="footer">
    <div class="footer-brand">Hyro</div>
    <div class="footer-contact">
      <strong>Support:</strong> <a href="mailto:support@usehyro.com">support@usehyro.com</a>
    </div>
    <div class="footer-contact">
      <strong>Website:</strong> <a href="https://www.usehyro.com">www.usehyro.com</a>
    </div>
    <div class="footer-date">Report generated on ${new Date().toLocaleString('en-GB', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })}</div>
  </div>
</body>
</html>
`;

    // Step 1: Request PDF generation from pdfshift.io
    const pdfResponse = await fetch('https://api.pdfshift.io/v3/convert/pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + btoa('api:' + (Deno.env.get('PDFSHIFT_API_KEY') || 'sk_test_key')),
      },
      body: JSON.stringify({
        source: html,
        filename: `after-action-report-${bookingId}.pdf`,
      }),
    });

    console.log('PDF generation request status:', pdfResponse.status);
    console.log('PDF generation response content-type:', pdfResponse.headers.get('content-type'));

    if (!pdfResponse.ok) {
      const errorText = await pdfResponse.text();
      console.error('PDF generation failed:', errorText);
      throw new Error(`Failed to generate PDF (${pdfResponse.status}): ${errorText}`);
    }

    // Step 2: Parse the JSON response to get the PDF URL
    const pdfResponseData = await pdfResponse.json();
    console.log('PDF generation response:', JSON.stringify(pdfResponseData, null, 2));

    if (!pdfResponseData.success || !pdfResponseData.url) {
      throw new Error(`PDF generation failed: ${JSON.stringify(pdfResponseData)}`);
    }

    const pdfUrl = pdfResponseData.url;
    console.log('PDF URL from pdfshift:', pdfUrl);
    console.log('PDF file size:', pdfResponseData.filesize, 'bytes');

    // Step 3: Fetch the actual PDF from the URL
    const pdfDownloadResponse = await fetch(pdfUrl);
    
    if (!pdfDownloadResponse.ok) {
      throw new Error(`Failed to download PDF from ${pdfUrl}: ${pdfDownloadResponse.status} ${pdfDownloadResponse.statusText}`);
    }

    const pdfContentType = pdfDownloadResponse.headers.get('content-type');
    console.log('PDF download content-type:', pdfContentType);

    if (!pdfContentType || !pdfContentType.includes('application/pdf')) {
      const responseText = await pdfDownloadResponse.text();
      console.error('Downloaded content is not a PDF. Content-type:', pdfContentType);
      console.error('Response preview:', responseText.substring(0, 500));
      throw new Error('Downloaded file is not a PDF');
    }

    // Step 4: Get the PDF as ArrayBuffer and convert to Uint8Array
    const pdfArrayBuffer = await pdfDownloadResponse.arrayBuffer();
    const pdfUint8Array = new Uint8Array(pdfArrayBuffer);
    
    // Verify the PDF starts with the correct PDF header (%PDF)
    const pdfHeader = String.fromCharCode(...pdfUint8Array.slice(0, 4));
    if (pdfHeader !== '%PDF') {
      console.error('Invalid PDF header:', pdfHeader, 'First 20 bytes:', Array.from(pdfUint8Array.slice(0, 20)));
      throw new Error('Downloaded file is not a valid PDF - missing PDF header');
    }
    
    console.log('PDF downloaded successfully, size:', pdfUint8Array.length, 'bytes');
    
    const fileName = `reports/${bookingId}/${Date.now()}.pdf`;

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('after-action-reports')
      .upload(fileName, pdfUint8Array, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      // Provide more helpful error message
      if (uploadError.message?.includes('Bucket not found') || uploadError.statusCode === 404) {
        throw new Error('Storage bucket "after-action-reports" not found. Please create it in Supabase Dashboard > Storage.');
      }
      throw uploadError;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('after-action-reports')
      .getPublicUrl(uploadData.path);

    const { error: updateError } = await supabase
      .from('after_action_reports')
      .update({ pdf_url: publicUrl })
      .eq('booking_id', bookingId);

    if (updateError) throw updateError;

    // Save PDF to user_files for both vendor and renter
    // Using service role key, so we can insert for any user
    const listingTitle = report.listing.title;

    // Check if files already exist to prevent duplicates
    const { data: existingVendorFile } = await supabase
      .from('user_files')
      .select('id')
      .eq('user_id', report.vendor_id)
      .eq('related_report_id', report.id)
      .eq('file_type', 'after_action_report')
      .single();

    const { data: existingRenterFile } = await supabase
      .from('user_files')
      .select('id')
      .eq('user_id', report.renter_id)
      .eq('related_report_id', report.id)
      .eq('file_type', 'after_action_report')
      .single();

    // Insert for vendor (only if doesn't exist)
    if (!existingVendorFile) {
      const { error: vendorFileError } = await supabase
        .from('user_files')
        .insert({
          user_id: report.vendor_id,
          file_name: `After-Action Report - ${listingTitle}`,
          file_url: publicUrl,
          file_type: 'after_action_report',
          related_booking_id: bookingId,
          related_report_id: report.id,
          mime_type: 'application/pdf',
        });

      if (vendorFileError) {
        console.error('Error saving vendor file:', vendorFileError);
        // Don't throw - continue with renter file and email
      } else {
        console.log('Vendor file saved successfully');
      }
    } else {
      console.log('Vendor file already exists, skipping insert');
    }

    // Insert for renter (only if doesn't exist)
    if (!existingRenterFile) {
      const { error: renterFileError } = await supabase
        .from('user_files')
        .insert({
          user_id: report.renter_id,
          file_name: `After-Action Report - ${listingTitle}`,
          file_url: publicUrl,
          file_type: 'after_action_report',
          related_booking_id: bookingId,
          related_report_id: report.id,
          mime_type: 'application/pdf',
        });

      if (renterFileError) {
        console.error('Error saving renter file:', renterFileError);
        // Don't throw - continue with email
      } else {
        console.log('Renter file saved successfully');
      }
    } else {
      console.log('Renter file already exists, skipping insert');
    }

    // Send email with after-action report
    try {
      const { data: emailData, error: emailError } = await supabase.functions.invoke('send-after-action-email', {
        body: {
          reportId: report.id,
          pdfUrl: publicUrl,
        },
      });
      
      if (emailError) {
        console.error('Error sending after-action email:', emailError);
        // Don't throw - PDF generation succeeded, email failure shouldn't fail the whole operation
      } else {
        console.log('After-action email sent successfully');
      }
    } catch (emailErr: any) {
      console.error('Failed to invoke email function:', emailErr);
      // Don't throw - continue with success response
    }

    return new Response(
      JSON.stringify({ success: true, pdfUrl: publicUrl }),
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
