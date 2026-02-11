/*
  # Fix Infinite Recursion in Profiles RLS

  ## Problem
  - The `is_admin()` function queries the profiles table
  - Admin policies on profiles table call `is_admin()`
  - This creates infinite recursion during policy evaluation

  ## Solution
  1. Drop the is_admin() function with CASCADE (removes all dependent policies)
  2. Recreate the `is_admin()` function with SECURITY DEFINER to bypass RLS
  3. Recreate all admin policies for affected tables

  ## Changes
  - Drop and recreate `is_admin()` function with SECURITY DEFINER
  - Recreate admin policies for profiles, listings, bookings, messages, and notifications
*/

-- Drop is_admin function with CASCADE to remove all dependent policies
DROP FUNCTION IF EXISTS is_admin() CASCADE;

-- Recreate is_admin function with SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_admin = true
  );
$$;

-- Recreate admin policies for profiles
CREATE POLICY "Admins can view all profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all profiles"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- Recreate admin policies for listings
CREATE POLICY "Admins can view all listings"
  ON listings
  FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all listings"
  ON listings
  FOR UPDATE
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "Admins can delete all listings"
  ON listings
  FOR DELETE
  TO authenticated
  USING (is_admin());

-- Recreate admin policies for bookings
CREATE POLICY "Admins can view all bookings"
  ON bookings
  FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all bookings"
  ON bookings
  FOR UPDATE
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "Admins can delete all bookings"
  ON bookings
  FOR DELETE
  TO authenticated
  USING (is_admin());

-- Recreate admin policies for messages
CREATE POLICY "Admins can view all messages"
  ON messages
  FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can insert messages to any conversation"
  ON messages
  FOR INSERT
  TO authenticated
  WITH CHECK (is_admin());

-- Recreate admin policies for notifications
CREATE POLICY "Admins can view all notifications"
  ON notifications
  FOR SELECT
  TO authenticated
  USING (is_admin());
