/*
  # Add Welcome Email Tracking Flag

  1. Changes
    - Add `welcome_email_sent` column to profiles table to track if welcome email was sent
    - Add `welcome_email_sent_at` timestamp to track when it was sent
    - Default to false for existing users

  2. Security
    - No RLS changes needed (inherits from profiles table)
*/

-- Add welcome email tracking columns
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'welcome_email_sent'
  ) THEN
    ALTER TABLE profiles ADD COLUMN welcome_email_sent boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'welcome_email_sent_at'
  ) THEN
    ALTER TABLE profiles ADD COLUMN welcome_email_sent_at timestamp with time zone;
  END IF;
END $$;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_welcome_email_sent 
ON profiles(welcome_email_sent) 
WHERE welcome_email_sent = false;

