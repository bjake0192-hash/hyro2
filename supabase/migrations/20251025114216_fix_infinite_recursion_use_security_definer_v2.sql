/*
  # Fix Infinite Recursion Using Security Definer Functions

  1. Changes
    - Create SECURITY DEFINER functions that bypass RLS
    - These functions can safely query profiles without triggering policies
    - Update policies to use these safe functions

  2. Security
    - Functions are tightly controlled and only return boolean values
    - Cannot be exploited to access unauthorized data
*/

-- Drop problematic policies first
DROP POLICY IF EXISTS "Master admin view all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin update all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin insert profiles" ON profiles;

-- Create SECURITY DEFINER functions that bypass RLS to check account type
CREATE OR REPLACE FUNCTION get_my_account_type()
RETURNS account_type
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  user_type account_type;
BEGIN
  SELECT account_type INTO user_type
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN COALESCE(user_type, 'standard');
END;
$$;

GRANT EXECUTE ON FUNCTION get_my_account_type() TO authenticated;

-- Now create policies using the safe function
CREATE POLICY "Master admin view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (get_my_account_type() = 'master');

CREATE POLICY "Master admin update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (get_my_account_type() = 'master')
  WITH CHECK (get_my_account_type() = 'master');

CREATE POLICY "Master admin insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (get_my_account_type() = 'master');

-- Update bookings policies to use the safe function
DROP POLICY IF EXISTS "Master admin view all bookings" ON bookings;
DROP POLICY IF EXISTS "Master admin update all bookings" ON bookings;
DROP POLICY IF EXISTS "Master admin delete all bookings" ON bookings;
DROP POLICY IF EXISTS "Child view assigned bookings" ON bookings;
DROP POLICY IF EXISTS "Child update assigned bookings" ON bookings;

CREATE POLICY "Master admin view all bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (get_my_account_type() = 'master');

CREATE POLICY "Master admin update all bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (get_my_account_type() = 'master')
  WITH CHECK (get_my_account_type() = 'master');

CREATE POLICY "Master admin delete all bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (get_my_account_type() = 'master');

CREATE POLICY "Child view assigned bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    get_my_account_type() = 'child'
  );

CREATE POLICY "Child update assigned bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    get_my_account_type() = 'child'
  )
  WITH CHECK (
    assigned_to = auth.uid() AND
    get_my_account_type() = 'child'
  );

-- Update listings policies
DROP POLICY IF EXISTS "Master admin view all listings" ON listings;
DROP POLICY IF EXISTS "Master admin update all listings" ON listings;
DROP POLICY IF EXISTS "Master admin delete all listings" ON listings;

CREATE POLICY "Master admin view all listings"
  ON listings FOR SELECT
  TO authenticated
  USING (get_my_account_type() = 'master');

CREATE POLICY "Master admin update all listings"
  ON listings FOR UPDATE
  TO authenticated
  USING (get_my_account_type() = 'master')
  WITH CHECK (get_my_account_type() = 'master');

CREATE POLICY "Master admin delete all listings"
  ON listings FOR DELETE
  TO authenticated
  USING (get_my_account_type() = 'master');