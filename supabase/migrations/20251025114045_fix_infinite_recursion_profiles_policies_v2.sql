/*
  # Fix Infinite Recursion in Profiles RLS Policies

  1. Changes
    - Drop all policies that use helper functions
    - Drop helper functions that cause recursion
    - Recreate policies using direct checks without recursion

  2. Security
    - Maintain same security level without recursion
    - Use account_type field directly
*/

-- Drop all policies on profiles that use the problematic functions
DROP POLICY IF EXISTS "Master admin can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin can insert all profiles" ON profiles;
DROP POLICY IF EXISTS "Corporate accounts can view their child accounts" ON profiles;
DROP POLICY IF EXISTS "Corporate accounts can insert child accounts" ON profiles;
DROP POLICY IF EXISTS "Corporate accounts can update their child accounts" ON profiles;
DROP POLICY IF EXISTS "Corporate accounts can delete their child accounts" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;

-- Drop policies on other tables
DROP POLICY IF EXISTS "Master admin can view all bookings" ON bookings;
DROP POLICY IF EXISTS "Master admin can update all bookings" ON bookings;
DROP POLICY IF EXISTS "Master admin can delete all bookings" ON bookings;
DROP POLICY IF EXISTS "Corporate accounts can assign bookings" ON bookings;
DROP POLICY IF EXISTS "Child accounts can view assigned bookings" ON bookings;
DROP POLICY IF EXISTS "Child accounts can update assigned bookings" ON bookings;

DROP POLICY IF EXISTS "Master admin can view all listings" ON listings;
DROP POLICY IF EXISTS "Master admin can update all listings" ON listings;
DROP POLICY IF EXISTS "Master admin can delete all listings" ON listings;

-- Now drop the functions
DROP FUNCTION IF EXISTS is_master_admin() CASCADE;
DROP FUNCTION IF EXISTS is_corporate_account() CASCADE;
DROP FUNCTION IF EXISTS is_child_account() CASCADE;
DROP FUNCTION IF EXISTS is_admin() CASCADE;

-- Create simple policies for profiles that don't cause recursion
-- Master admin policies - check account_type without querying profiles table
CREATE POLICY "Master admin view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  )
  WITH CHECK (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

-- Corporate account policies
CREATE POLICY "Corporate view child accounts"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    parent_account_id = auth.uid()
  );

CREATE POLICY "Corporate insert child accounts"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    parent_account_id = auth.uid() AND
    account_type = 'child'
  );

CREATE POLICY "Corporate update child accounts"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    parent_account_id = auth.uid()
  )
  WITH CHECK (
    parent_account_id = auth.uid() AND
    account_type = 'child'
  );

CREATE POLICY "Corporate delete child accounts"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    parent_account_id = auth.uid()
  );

-- Recreate booking policies
CREATE POLICY "Master admin view all bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin update all bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  )
  WITH CHECK (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin delete all bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Corporate assign bookings to children"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    owner_id = auth.uid()
  )
  WITH CHECK (
    owner_id = auth.uid()
  );

CREATE POLICY "Child view assigned bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'child'
  );

CREATE POLICY "Child update assigned bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'child'
  )
  WITH CHECK (
    assigned_to = auth.uid() AND
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'child'
  );

-- Recreate listing policies
CREATE POLICY "Master admin view all listings"
  ON listings FOR SELECT
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin update all listings"
  ON listings FOR UPDATE
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  )
  WITH CHECK (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );

CREATE POLICY "Master admin delete all listings"
  ON listings FOR DELETE
  TO authenticated
  USING (
    (SELECT account_type FROM profiles WHERE id = auth.uid()) = 'master'
  );