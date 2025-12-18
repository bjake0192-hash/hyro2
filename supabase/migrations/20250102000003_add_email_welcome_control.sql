/*
  # Add Welcome Email Control Settings

  1. Changes
    - Add a settings table to control welcome email sending globally
    - Allows temporarily disabling welcome emails when hitting rate limits
    - Can be toggled on/off without dropping triggers

  2. Security
    - Only admins should be able to modify this setting
    - Default is enabled (true)
*/

-- Create a simple settings table for email controls
CREATE TABLE IF NOT EXISTS public.email_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  welcome_emails_enabled BOOLEAN DEFAULT true,
  welcome_emails_paused_until TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by TEXT
);

-- Insert default setting if it doesn't exist
INSERT INTO public.email_settings (id, welcome_emails_enabled)
VALUES ('global', true)
ON CONFLICT (id) DO NOTHING;

-- Add RLS policies (only admins can modify)
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Anyone can read email settings"
  ON public.email_settings
  FOR SELECT
  USING (true);

-- Only service role can update (via Edge Functions or admin)
-- In practice, you'll update this via SQL Editor with service role
-- For now, we'll allow updates but you should restrict this in production

-- Update the trigger function to check the global setting
CREATE OR REPLACE FUNCTION public.send_welcome_email_on_confirmation()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  user_email TEXT;
  user_full_name TEXT;
  edge_function_url TEXT;
  supabase_service_key TEXT;
  welcome_email_already_sent BOOLEAN;
  emails_enabled BOOLEAN;
  paused_until TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Check if welcome emails are globally disabled or paused
  SELECT welcome_emails_enabled, welcome_emails_paused_until
  INTO emails_enabled, paused_until
  FROM public.email_settings
  WHERE id = 'global';
  
  -- Default to enabled if setting doesn't exist
  IF emails_enabled IS NULL THEN
    emails_enabled := true;
  END IF;
  
  -- Skip if globally disabled
  IF NOT emails_enabled THEN
    RAISE LOG 'Welcome emails are globally disabled. Skipping for user: %', NEW.email;
    RETURN NEW;
  END IF;
  
  -- Skip if paused until a future date
  IF paused_until IS NOT NULL AND paused_until > NOW() THEN
    RAISE LOG 'Welcome emails are paused until %. Skipping for user: %', paused_until, NEW.email;
    RETURN NEW;
  END IF;
  
  -- Only trigger if email_confirmed_at changed from NULL to a timestamp
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    -- Atomically check and set the welcome_email_sent flag to prevent race conditions
    UPDATE public.profiles
    SET welcome_email_sent = true
    WHERE id = NEW.id
      AND (welcome_email_sent IS NULL OR welcome_email_sent = false)
    RETURNING full_name, welcome_email_sent INTO user_full_name, welcome_email_already_sent;
    
    -- If no row was updated, the email was already sent (or being processed by another trigger)
    IF NOT FOUND OR welcome_email_already_sent THEN
      RAISE LOG 'Welcome email already sent or being processed for user: %. Skipping.', NEW.email;
      RETURN NEW;
    END IF;
    
    -- Get user email
    user_email := NEW.email;
    
    -- Construct Edge Function URL
    edge_function_url := 'https://vcxcrconlsrlfmwhrrqf.supabase.co/functions/v1/send-welcome-email';
    
    -- Get service role key
    supabase_service_key := current_setting('app.settings.service_role_key', true);
    
    -- Call the Edge Function via HTTP using pg_net
    BEGIN
      PERFORM net.http_post(
        url := edge_function_url,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', COALESCE(
            'Bearer ' || supabase_service_key,
            'Bearer ' || current_setting('app.settings.supabase_service_key', true)
          )
        )::jsonb,
        body := jsonb_build_object(
          'userId', NEW.id,
          'email', user_email,
          'fullName', COALESCE(user_full_name, '')
        )::jsonb
      );
      
      RAISE LOG 'Welcome email triggered for user: %', user_email;
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Failed to trigger welcome email for user %: %', user_email, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error in send_welcome_email_on_confirmation for user %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;

