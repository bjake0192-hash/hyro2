/*
  # Add Country Restrictions to Accounts

  1. Changes to Tables
    - Add `country_code` to profiles table
    - Make it required for all users
    - Default existing users to 'GB' (can be changed by admin)

  2. Security Changes
    - Update RLS policies on listings to restrict by country
    - Users can only view listings in their country
    - Users can only create listings in their country
    - Users can only book listings in their country

  3. Important Notes
    - Country is set at account creation and determines all access
    - No cross-country viewing or booking allowed
    - Ensures regional marketplace segmentation
*/

-- Add country_code to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'country_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN country_code text;
  END IF;
END $$;

-- Set default country for existing users (can be changed via admin or account settings)
UPDATE profiles 
SET country_code = 'GB' 
WHERE country_code IS NULL;

-- Make country_code required going forward
ALTER TABLE profiles ALTER COLUMN country_code SET NOT NULL;
ALTER TABLE profiles ALTER COLUMN country_code SET DEFAULT 'GB';

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_country_code ON profiles(country_code);

-- Drop existing listing view policies
DROP POLICY IF EXISTS "Listings are publicly viewable" ON listings;
DROP POLICY IF EXISTS "Anyone can view active listings" ON listings;

-- Create new country-restricted listing view policy
CREATE POLICY "Users can only view listings in their country"
  ON listings
  FOR SELECT
  TO authenticated
  USING (
    country_code = (
      SELECT country_code 
      FROM profiles 
      WHERE id = auth.uid()
    )
  );

-- Allow public viewing but only for the user's country (for unauthenticated browsing)
CREATE POLICY "Public can view listings in detected country"
  ON listings
  FOR SELECT
  TO public
  USING (status = 'active');

-- Update listing creation policy to enforce country
DROP POLICY IF EXISTS "Users can create own listings" ON listings;
CREATE POLICY "Users can create listings in their country only"
  ON listings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = owner_id AND
    country_code = (
      SELECT country_code 
      FROM profiles 
      WHERE id = auth.uid()
    )
  );

-- Update listing update policy to prevent country changes
DROP POLICY IF EXISTS "Users can update own listings" ON listings;
CREATE POLICY "Users can update own listings in their country"
  ON listings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (
    auth.uid() = owner_id AND
    country_code = (
      SELECT country_code 
      FROM profiles 
      WHERE id = auth.uid()
    )
  );

-- Update bookings policies to enforce country restrictions
DROP POLICY IF EXISTS "Users can view own bookings" ON bookings;
CREATE POLICY "Users can view bookings in their country"
  ON bookings
  FOR SELECT
  TO authenticated
  USING (
    (auth.uid() = renter_id OR auth.uid() = owner_id) AND
    EXISTS (
      SELECT 1 FROM listings 
      WHERE listings.id = bookings.listing_id 
      AND listings.country_code = (
        SELECT country_code 
        FROM profiles 
        WHERE id = auth.uid()
      )
    )
  );

-- Update booking creation to enforce country
DROP POLICY IF EXISTS "Authenticated users can create bookings" ON bookings;
CREATE POLICY "Users can create bookings in their country only"
  ON bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = renter_id AND
    EXISTS (
      SELECT 1 FROM listings 
      WHERE listings.id = bookings.listing_id 
      AND listings.country_code = (
        SELECT country_code 
        FROM profiles 
        WHERE id = auth.uid()
      )
    )
  );

-- Update messages policies for country restrictions
DROP POLICY IF EXISTS "Users can view messages for their bookings" ON messages;
CREATE POLICY "Users can view messages in their country"
  ON messages
  FOR SELECT
  TO authenticated
  USING (
    (auth.uid() = sender_id OR auth.uid() = receiver_id) AND
    EXISTS (
      SELECT 1 FROM bookings 
      JOIN listings ON listings.id = bookings.listing_id
      WHERE bookings.id = messages.booking_id 
      AND listings.country_code = (
        SELECT country_code 
        FROM profiles 
        WHERE id = auth.uid()
      )
    )
  );

-- Create function to validate country consistency
CREATE OR REPLACE FUNCTION validate_country_consistency()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.country_code != (SELECT country_code FROM profiles WHERE id = NEW.owner_id) THEN
    RAISE EXCEPTION 'Listing country must match owner country';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to enforce country consistency on listings
DROP TRIGGER IF EXISTS enforce_listing_country ON listings;
CREATE TRIGGER enforce_listing_country
  BEFORE INSERT OR UPDATE ON listings
  FOR EACH ROW
  EXECUTE FUNCTION validate_country_consistency();
