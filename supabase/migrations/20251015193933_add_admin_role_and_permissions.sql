/*
  # Add Admin Role and Permissions

  1. Changes
    - Add `is_admin` column to profiles table
    - Create helper function to check if user is admin
    - Update RLS policies to allow admin access to all records
    - Add admin policies for bookings, listings, and profiles

  2. Security
    - Only users with is_admin = true can access admin functions
    - Admins can view, update, and manage all bookings
    - Admins can view and manage all listings
    - Admins can view and update all profiles
    - Regular users maintain their existing restricted access
*/

-- Add is_admin column to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_admin boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Create function to check if current user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_admin = true
  );
END;
$$;

GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

-- Add admin policies for profiles
CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_admin());

-- Add admin policies for listings
CREATE POLICY "Admins can view all listings"
  ON listings FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all listings"
  ON listings FOR UPDATE
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can delete all listings"
  ON listings FOR DELETE
  TO authenticated
  USING (is_admin());

-- Add admin policies for bookings
CREATE POLICY "Admins can view all bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can update all bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can delete all bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (is_admin());

-- Add admin policies for messages
CREATE POLICY "Admins can view all messages"
  ON messages FOR SELECT
  TO authenticated
  USING (is_admin());

CREATE POLICY "Admins can insert messages to any conversation"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (is_admin());

-- Add admin policies for notifications
CREATE POLICY "Admins can view all notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (is_admin());
