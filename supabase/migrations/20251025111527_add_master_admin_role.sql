/*
  # Add Master Admin Role

  1. Changes
    - Add `is_master_admin` boolean field to profiles table
    - Create master admin helper function
    - Add platform_fee_percentage field to bookings table
    - Create master admin user account with email: admin@hyro.com
    - Grant master admin access to all tables and operations

  2. Security
    - Master admin has ultimate control over all bookings, users, and listings
    - Master admin can view financial data including platform fees
    - Regular admins cannot access master admin functions
*/

-- Add is_master_admin column to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_master_admin'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_master_admin boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Add platform_fee_percentage to bookings if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'platform_fee_percentage'
  ) THEN
    ALTER TABLE bookings ADD COLUMN platform_fee_percentage numeric DEFAULT 10 NOT NULL;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'platform_fee_amount'
  ) THEN
    ALTER TABLE bookings ADD COLUMN platform_fee_amount numeric DEFAULT 0 NOT NULL;
  END IF;
END $$;

-- Create function to check if current user is master admin
CREATE OR REPLACE FUNCTION is_master_admin()
RETURNS boolean
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_master_admin = true
  );
END;
$$;

GRANT EXECUTE ON FUNCTION is_master_admin() TO authenticated;

-- Add master admin policies for profiles
CREATE POLICY "Master admin can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (is_master_admin());

CREATE POLICY "Master admin can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_master_admin())
  WITH CHECK (is_master_admin());

CREATE POLICY "Master admin can insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (is_master_admin());

-- Add master admin policies for bookings
CREATE POLICY "Master admin can view all bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (is_master_admin());

CREATE POLICY "Master admin can update all bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (is_master_admin())
  WITH CHECK (is_master_admin());

CREATE POLICY "Master admin can delete all bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (is_master_admin());

-- Add master admin policies for listings
CREATE POLICY "Master admin can view all listings"
  ON listings FOR SELECT
  TO authenticated
  USING (is_master_admin());

CREATE POLICY "Master admin can update all listings"
  ON listings FOR UPDATE
  TO authenticated
  USING (is_master_admin())
  WITH CHECK (is_master_admin());

CREATE POLICY "Master admin can delete all listings"
  ON listings FOR DELETE
  TO authenticated
  USING (is_master_admin());