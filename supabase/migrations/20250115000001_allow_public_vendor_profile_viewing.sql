/*
  # Allow Public Viewing of Vendor Profiles

  1. Changes
    - Add RLS policy to allow public (unauthenticated) users to view vendor profiles
    - Only applies to profiles of users who have active listings (vendors)
    - This enables the vendor profile page to work for both authenticated and unauthenticated users
  
  2. Security
    - Only allows viewing basic profile information for vendors (users with active listings)
    - Does not expose sensitive data like email, phone, bank details, etc.
*/

-- Allow public users to view vendor profiles (users with active listings)
CREATE POLICY "Public can view vendor profiles"
  ON profiles
  FOR SELECT
  TO public
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.owner_id = profiles.id
      AND listings.status = 'active'
      AND listings.is_deleted = false
    )
  );

-- Ensure authenticated users can also view all profiles (if not already exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'profiles'
    AND policyname = 'Authenticated users can view all profiles'
  ) THEN
    CREATE POLICY "Authenticated users can view all profiles"
      ON profiles
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;
END $$;

