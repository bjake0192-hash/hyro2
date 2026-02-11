/*
  # Add Logo URL to Profiles Table

  1. Changes
    - Add logo_url column to profiles table to store business logo URLs
    - Allow null values as logos are optional
  
  2. Purpose
    - Enable businesses to upload and display their logo
    - Personalize the dashboard experience for business users
*/

-- Add logo_url column to profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'logo_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN logo_url text;
  END IF;
END $$;
