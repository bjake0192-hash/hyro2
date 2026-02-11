/*
  # Create Daily Booking Reminder Function

  1. Function
    - Creates a database function to send notifications for bookings starting today
    - Can be called directly by cron job without needing edge function

  2. Cron Job
    - Schedules the function to run daily at 8:00 AM UTC
    - Automatically sends notifications to both parties
*/

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS send_daily_booking_reminders();

-- Create function to send daily booking reminders
CREATE OR REPLACE FUNCTION send_daily_booking_reminders()
RETURNS INTEGER AS $$
DECLARE
  booking_record RECORD;
  notifications_sent INTEGER := 0;
  today_date DATE := CURRENT_DATE;
BEGIN
  -- Loop through all bookings starting today
  FOR booking_record IN
    SELECT 
      b.id,
      b.owner_id,
      b.renter_id,
      l.title as listing_title,
      op.company_name as owner_company,
      op.full_name as owner_name,
      rp.full_name as renter_name
    FROM bookings b
    LEFT JOIN listings l ON b.listing_id = l.id
    LEFT JOIN profiles op ON b.owner_id = op.id
    LEFT JOIN profiles rp ON b.renter_id = rp.id
    WHERE b.start_date = today_date
    AND b.status IN ('confirmed', 'pending')
  LOOP
    -- Insert notification for vendor
    INSERT INTO notifications (
      user_id,
      type,
      title,
      message,
      related_booking_id
    ) VALUES (
      booking_record.owner_id,
      'booking_reminder',
      'Booking Starting Today',
      'Your booking for ' || COALESCE(booking_record.listing_title, 'Item') || 
      ' with ' || COALESCE(booking_record.renter_name, 'Client') || ' starts today!',
      booking_record.id
    );
    
    -- Insert notification for client
    INSERT INTO notifications (
      user_id,
      type,
      title,
      message,
      related_booking_id
    ) VALUES (
      booking_record.renter_id,
      'booking_reminder',
      'Booking Starting Today',
      'Your rental of ' || COALESCE(booking_record.listing_title, 'Item') || 
      ' from ' || COALESCE(booking_record.owner_company, booking_record.owner_name, 'Vendor') || ' starts today!',
      booking_record.id
    );
    
    notifications_sent := notifications_sent + 2;
  END LOOP;
  
  RETURN notifications_sent;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Remove existing cron job if it exists (ignore errors)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'daily-booking-reminders-db'
  ) THEN
    PERFORM cron.unschedule('daily-booking-reminders-db');
  END IF;
EXCEPTION
  WHEN undefined_table THEN
    NULL;
  WHEN undefined_function THEN
    NULL;
END $$;

-- Create cron job to run daily at 8:00 AM UTC
DO $$
BEGIN
  PERFORM cron.schedule(
    'daily-booking-reminders-db',
    '0 8 * * *',
    'SELECT send_daily_booking_reminders();'
  );
EXCEPTION
  WHEN undefined_table THEN
    RAISE NOTICE 'pg_cron extension not available - cron job not scheduled. You can manually call send_daily_booking_reminders() or set up external scheduling.';
  WHEN undefined_function THEN
    RAISE NOTICE 'pg_cron extension not available - cron job not scheduled. You can manually call send_daily_booking_reminders() or set up external scheduling.';
END $$;