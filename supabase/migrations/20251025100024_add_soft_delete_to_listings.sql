/*
  # Add Soft Delete to Listings

  1. Changes
    - Add `is_deleted` boolean field to listings table
    - Add `deleted_at` timestamp field to track when listing was deleted
    - Update public access policies to exclude deleted listings
    - Maintain owner access to deleted listings for restoration

  2. Security
    - Deleted listings are not visible in public searches
    - Owners can still view and restore their deleted listings
    - Admins can see all listings including deleted ones
*/

-- Add soft delete fields to listings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'is_deleted'
  ) THEN
    ALTER TABLE listings ADD COLUMN is_deleted boolean DEFAULT false NOT NULL;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE listings ADD COLUMN deleted_at timestamptz;
  END IF;
END $$;

-- Drop existing public listing policies
DROP POLICY IF EXISTS "Anyone can view active listings" ON listings;
DROP POLICY IF EXISTS "Public can view listings" ON listings;

-- Create new policy that excludes deleted listings for public
CREATE POLICY "Public can view non-deleted listings"
  ON listings FOR SELECT
  TO anon, authenticated
  USING (is_deleted = false);

-- Owners can see their own deleted listings
CREATE POLICY "Owners can view own deleted listings"
  ON listings FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid());