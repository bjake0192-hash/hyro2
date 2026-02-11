import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { monthKey } = await req.json();

    if (!monthKey) {
      return new Response(
        JSON.stringify({ error: 'Month key is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const [year, month] = monthKey.split('-');

    console.log('Generating invoice for:', { monthKey, year, month, userId: user.id });

    const { data: allBookings, error: bookingsError } = await supabase
      .from('bookings')
      .select(`
        *,
        listing:listings(title, images),
        owner:profiles!bookings_owner_id_fkey(full_name, company_name)
      `)
      .eq('renter_id', user.id)
      .order('start_date', { ascending: true });

    if (bookingsError) {
      console.error('Error fetching bookings:', bookingsError);
      throw bookingsError;
    }

    console.log('Total bookings fetched:', allBookings?.length || 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const pastBookings = allBookings?.filter((booking: any) => {
      const isPast = booking.status === 'completed' || (booking.status !== 'cancelled' && new Date(booking.end_date) < today);
      return isPast;
    }) || [];

    console.log('Past bookings:', pastBookings.length);

    const bookings = pastBookings.filter((booking: any) => {
      const bookingDate = new Date(booking.start_date);
      const matchesMonth = bookingDate.getFullYear() === parseInt(year) &&
             bookingDate.getMonth() === parseInt(month) - 1;

      if (matchesMonth) {
        console.log('Found matching booking:', {
          id: booking.id,
          start_date: booking.start_date,
          status: booking.status
        });
      }

      return matchesMonth;
    });

    console.log('Bookings matching month:', bookings.length);

    if (!bookings || bookings.length === 0) {
      return new Response(
        JSON.stringify({
          error: 'No bookings found for this month',
          debug: {
            requestedMonth: monthKey,
            totalBookingsFetched: allBookings?.length || 0,
            pastBookingsCount: pastBookings.length,
            pastBookingsDetails: pastBookings.map((b: any) => ({
              id: b.id,
              start_date: b.start_date,
              end_date: b.end_date,
              status: b.status,
              month: new Date(b.start_date).toISOString().substring(0, 7)
            }))
          }
        }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, email, company_name, vat_number')
      .eq('id', user.id)
      .single();

    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]);
    const { width, height } = page.getSize();

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const primaryColor = rgb(0.14, 0.54, 0.88);
    const darkColor = rgb(0.1, 0.1, 0.1);
    const lightGray = rgb(0.5, 0.5, 0.5);
    const veryLightGray = rgb(0.95, 0.95, 0.95);

    const logoText = 'HYRO';
    page.drawText(logoText, {
      x: 50,
      y: height - 60,
      size: 36,
      font: boldFont,
      color: primaryColor,
    });

    const date = new Date();
    const monthLabel = new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });

    page.drawText('MONTHLY INVOICE', {
      x: 50,
      y: height - 120,
      size: 24,
      font: boldFont,
      color: darkColor,
    });

    page.drawText(`Period: ${monthLabel}`, {
      x: 50,
      y: height - 145,
      size: 12,
      font: font,
      color: lightGray,
    });

    page.drawText(`Generated: ${date.toLocaleDateString('en-GB')}`, {
      x: width - 200,
      y: height - 60,
      size: 10,
      font: font,
      color: lightGray,
    });

    let yPosition = height - 200;

    page.drawText('BILLED TO:', {
      x: 50,
      y: yPosition,
      size: 10,
      font: boldFont,
      color: darkColor,
    });

    yPosition -= 20;
    page.drawText(profile?.full_name || 'N/A', {
      x: 50,
      y: yPosition,
      size: 11,
      font: font,
      color: darkColor,
    });

    if (profile?.company_name) {
      yPosition -= 15;
      page.drawText(profile.company_name, {
        x: 50,
        y: yPosition,
        size: 10,
        font: font,
        color: darkColor,
      });
    }

    yPosition -= 15;
    page.drawText(profile?.email || user.email || 'N/A', {
      x: 50,
      y: yPosition,
      size: 10,
      font: font,
      color: lightGray,
    });

    if (profile?.vat_number) {
      yPosition -= 15;
      page.drawText(`VAT: ${profile.vat_number}`, {
        x: 50,
        y: yPosition,
        size: 10,
        font: font,
        color: lightGray,
      });
    }

    yPosition -= 40;

    page.drawRectangle({
      x: 50,
      y: yPosition - 25,
      width: width - 100,
      height: 25,
      color: veryLightGray,
    });

    page.drawText('ITEM', {
      x: 60,
      y: yPosition - 15,
      size: 10,
      font: boldFont,
      color: darkColor,
    });

    page.drawText('PERIOD', {
      x: 280,
      y: yPosition - 15,
      size: 10,
      font: boldFont,
      color: darkColor,
    });

    page.drawText('AMOUNT', {
      x: width - 150,
      y: yPosition - 15,
      size: 10,
      font: boldFont,
      color: darkColor,
    });

    yPosition -= 35;

    let total = 0;

    for (const booking of bookings) {
      if (yPosition < 100) {
        const newPage = pdfDoc.addPage([595, 842]);
        page.drawText('Continued on next page...', {
          x: 50,
          y: 50,
          size: 10,
          font: font,
          color: lightGray,
        });
        yPosition = height - 50;
      }

      const itemTitle = booking.listing?.title || 'Equipment Rental';
      const truncatedTitle = itemTitle.length > 30 ? itemTitle.substring(0, 27) + '...' : itemTitle;

      page.drawText(truncatedTitle, {
        x: 60,
        y: yPosition,
        size: 10,
        font: font,
        color: darkColor,
      });

      const vendor = booking.owner?.company_name || booking.owner?.full_name || 'N/A';
      page.drawText(vendor.length > 25 ? vendor.substring(0, 22) + '...' : vendor, {
        x: 60,
        y: yPosition - 12,
        size: 8,
        font: font,
        color: lightGray,
      });

      const startDateStr = new Date(booking.start_date).toLocaleDateString('en-GB');
      const endDateStr = new Date(booking.end_date).toLocaleDateString('en-GB');
      page.drawText(`${startDateStr} -`, {
        x: 280,
        y: yPosition,
        size: 9,
        font: font,
        color: darkColor,
      });
      page.drawText(endDateStr, {
        x: 280,
        y: yPosition - 12,
        size: 9,
        font: font,
        color: darkColor,
      });

      const amount = Number(booking.total_amount).toFixed(2);
      page.drawText(`£${amount}`, {
        x: width - 150,
        y: yPosition,
        size: 10,
        font: font,
        color: darkColor,
      });

      total += Number(booking.total_amount);

      page.drawLine({
        start: { x: 50, y: yPosition - 20 },
        end: { x: width - 50, y: yPosition - 20 },
        thickness: 0.5,
        color: rgb(0.9, 0.9, 0.9),
      });

      yPosition -= 35;
    }

    yPosition -= 20;

    page.drawRectangle({
      x: width - 250,
      y: yPosition - 25,
      width: 200,
      height: 25,
      color: primaryColor,
    });

    page.drawText('TOTAL:', {
      x: width - 230,
      y: yPosition - 15,
      size: 12,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    page.drawText(`£${total.toFixed(2)}`, {
      x: width - 120,
      y: yPosition - 15,
      size: 12,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    page.drawText('Thank you for using Hyro', {
      x: 50,
      y: 50,
      size: 10,
      font: font,
      color: lightGray,
    });

    page.drawText('www.hyro.com | support@usehyro.com', {
      x: 50,
      y: 35,
      size: 9,
      font: font,
      color: lightGray,
    });

    const pdfBytes = await pdfDoc.save();

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="hyro-invoice-${monthKey}.pdf"`,
      },
    });
  } catch (error) {
    console.error('Error generating invoice PDF:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate PDF', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});