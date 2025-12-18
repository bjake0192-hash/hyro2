import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date().toISOString().split('T')[0];

    const { data: bookings, error: bookingsError } = await supabase
      .from('bookings')
      .select(`
        id,
        start_date,
        end_date,
        owner_id,
        renter_id,
        listing:listings(title),
        owner:profiles!bookings_owner_id_fkey(full_name, company_name, email_daily_reminders),
        renter:profiles!bookings_renter_id_fkey(full_name, email_daily_reminders)
      `)
      .eq('start_date', today)
      .in('status', ['confirmed', 'pending']);

    if (bookingsError) throw bookingsError;

    if (!bookings || bookings.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No bookings starting today', count: 0 }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const notifications = [];

    for (const booking of bookings) {
      const listingTitle = booking.listing?.title || 'Item';
      const vendorName = booking.owner?.company_name || booking.owner?.full_name || 'Vendor';
      const renterName = booking.renter?.full_name || 'Client';

      if (booking.owner?.email_daily_reminders) {
        notifications.push({
          user_id: booking.owner_id,
          type: 'booking_reminder',
          title: 'Booking Starting Today',
          message: `Your booking for ${listingTitle} with ${renterName} starts today!`,
          related_booking_id: booking.id,
        });
      }

      if (booking.renter?.email_daily_reminders) {
        notifications.push({
          user_id: booking.renter_id,
          type: 'booking_reminder',
          title: 'Booking Starting Today',
          message: `Your rental of ${listingTitle} from ${vendorName} starts today!`,
          related_booking_id: booking.id,
        });
      }
    }

    const { error: notificationError } = await supabase
      .from('notifications')
      .insert(notifications);

    if (notificationError) throw notificationError;

    return new Response(
      JSON.stringify({
        message: 'Daily booking reminders sent successfully',
        bookingsCount: bookings.length,
        notificationsSent: notifications.length,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error sending daily booking reminders:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});