/*
  # Set Up Daily Booking Reminders Cron Job

  1. Extension
    - Enable pg_cron extension for scheduled tasks

  2. Cron Job
    - Create a cron job that runs every day at 8:00 AM
    - Calls the send-daily-booking-reminders edge function
    - Sends notifications to both vendor and client for bookings starting today

  3. Notes
    - The cron job uses pg_net to make HTTP requests to the edge function
    - Runs at 08:00:00 UTC daily (adjust timezone as needed)
*/

-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP requests
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove existing cron job if it exists
SELECT cron.unschedule('daily-booking-reminders') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'daily-booking-reminders'
);

-- Create cron job to send daily booking reminders at 8:00 AM UTC every day
SELECT cron.schedule(
  'daily-booking-reminders',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/send-daily-booking-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key')
    ),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

-- Store Supabase URL and service role key in settings (these will be set by Supabase automatically)
-- Note: In production, these are already available as environment variables in edge functions
-- This is just for the cron job to access them