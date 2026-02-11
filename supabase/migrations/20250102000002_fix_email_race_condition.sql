/*
  # Fix Welcome Email Race Condition and Rate Limit Issues

  1. Changes
    - Update the trigger function to use atomic UPDATE with row-level locking
    - This prevents multiple simultaneous trigger executions from sending duplicate emails
    - Ensures only one email is sent per user, even if trigger fires multiple times

  2. Security
    - No RLS changes needed
    - Function runs with SECURITY DEFINER to bypass RLS for the update
*/

-- Drop and recreate the function with atomic check-and-set
DROP FUNCTION IF EXISTS public.send_welcome_email_on_confirmation();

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
    -- The UPDATE will only succeed if welcome_email_sent is NULL or false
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
    -- Update this URL to match your Supabase project URL
    edge_function_url := 'https://vcxcrconlsrlfmwhrrqf.supabase.co/functions/v1/send-welcome-email';
    
    -- Get service role key from vault (if stored) or use environment variable
    -- Note: In production, you should store this securely
    -- For now, we'll let the Edge Function handle authentication
    supabase_service_key := current_setting('app.settings.service_role_key', true);
    
    -- Call the Edge Function via HTTP using pg_net
    -- The Edge Function will use its own service role key from environment
    -- Use fire-and-forget approach - don't wait for response to avoid blocking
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
      
      -- Log for debugging
      RAISE LOG 'Welcome email triggered for user: %', user_email;
    EXCEPTION
      WHEN OTHERS THEN
        -- Log error but don't fail the transaction
        -- The Edge Function will handle retries if needed
        RAISE WARNING 'Failed to trigger welcome email for user %: %', user_email, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE WARNING 'Error in send_welcome_email_on_confirmation for user %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;

-- The trigger should already exist, but recreate it to ensure it's correct
DROP TRIGGER IF EXISTS on_email_confirmed ON auth.users;

CREATE TRIGGER on_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.send_welcome_email_on_confirmation();

