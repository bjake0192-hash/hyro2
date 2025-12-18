/*
  # Add Email Notification Preferences

  1. Changes
    - Add email notification preference columns to profiles table
      - `email_booking_confirmations` (boolean) - Receive booking confirmation emails
      - `email_booking_updates` (boolean) - Receive booking status update emails
      - `email_after_action_reports` (boolean) - Receive after-action report emails
      - `email_daily_reminders` (boolean) - Receive daily booking reminder emails
      - `email_marketing` (boolean) - Receive marketing and promotional emails
    
  2. Security
    - No RLS changes needed (inherits from profiles table)
    
  3. Notes
    - All email preferences default to true for existing users
    - Users can toggle these on/off in their account settings
*/

-- Add email preference columns to profiles
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email_booking_confirmations'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email_booking_confirmations boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email_booking_updates'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email_booking_updates boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email_after_action_reports'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email_after_action_reports boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email_daily_reminders'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email_daily_reminders boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email_marketing'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email_marketing boolean DEFAULT false;
  END IF;
END $$;