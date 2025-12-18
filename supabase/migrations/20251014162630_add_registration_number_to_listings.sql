/*
  # Add Registration/Serial Number to Listings

  1. Changes to Tables
    - Add `registration_number` column to `listings` table
      - Type: text (optional)
      - Description: Stores registration plate or serial number for vendor's internal tracking
      - This field is only visible to the listing owner, not to clients

  2. Security
    - No changes to RLS policies needed as existing policies already handle owner-only visibility
*/

-- Add registration_number column to listings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'registration_number'
  ) THEN
    ALTER TABLE listings ADD COLUMN registration_number text;
  END IF;
END $$;