/*
  # Send Welcome Email When User Confirms Email

  1. Changes
    - Create a function that sends a welcome email when a user's email is confirmed
    - Create a trigger that calls this function after email_confirmed_at is set
    - Uses Supabase Edge Function to send the email via Resend
    - Uses pg_net extension for HTTP requests

  2. Security
    - Function runs with elevated privileges to call Edge Function
    - Only triggers on email confirmation (when email_confirmed_at changes from NULL to a timestamp)
    - Requires RESEND_API_KEY to be set in Supabase Edge Function secrets

  3. Setup Instructions
    - Ensure pg_net extension is enabled in your Supabase project
    - Set RESEND_API_KEY in Supabase Edge Function secrets
    - Update the supabase_url in the function to match your project URL
*/

-- Enable pg_net extension if not already enabled (for HTTP requests)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS on_email_confirmed ON auth.users;
DROP FUNCTION IF EXISTS public.send_welcome_email_on_confirmation();

-- Create function to send welcome email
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
  response_status INT;
  welcome_email_already_sent BOOLEAN;
BEGIN
  -- Only trigger if email_confirmed_at changed from NULL to a timestamp
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    -- Atomically check and set the welcome_email_sent flag to prevent race conditions
    -- This uses a row-level lock to ensure only one trigger execution processes the email
    UPDATE public.profiles
    SET welcome_email_sent = true
    WHERE id = NEW.id
      AND (welcome_email_sent IS NULL OR welcome_email_sent = false)
    RETURNING full_name, welcome_email_sent INTO user_full_name, welcome_email_already_sent;
    
    -- If no row was updated, the email was already sent (or being processed)
    IF NOT FOUND OR welcome_email_already_sent THEN
      RAISE LOG 'Welcome email already sent or being processed for user: %. Skipping.', NEW.email;
      RETURN NEW;
    END IF;
    
    -- Get user email
    user_email := NEW.email;
    
    -- Construct Edge Function URL
    -- Update this URL to match your Supabase project URL
    edge_function_url := 'https://vcxcrconlsrlfmwhrrqf.supabase.co/functions/v1/send-welcome-email';
    
    -- Get service role key from vault (if stored) or use environment variable
    -- Note: In production, you should store this securely
    -- For now, we'll let the Edge Function handle authentication
    supabase_service_key := current_setting('app.settings.service_role_key', true);
    
    -- Call the Edge Function via HTTP using pg_net
    -- The Edge Function will use its own service role key from environment
    SELECT status INTO response_status
    FROM net.http_post(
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
    
    -- Log for debugging
    RAISE LOG 'Welcome email triggered for user: %, response status: %', user_email, response_status;
  END IF;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE WARNING 'Failed to send welcome email for user %: %', user_email, SQLERRM;
    RETURN NEW;
END;
$$;

-- Create trigger
CREATE TRIGGER on_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.send_welcome_email_on_confirmation();

