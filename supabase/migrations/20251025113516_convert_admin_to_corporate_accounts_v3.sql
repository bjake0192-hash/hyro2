/*
  # Convert Admin Accounts to Corporate Accounts System

  1. Changes
    - Add is_corporate_account field
    - Add parent_account_id to profiles for child accounts
    - Add account_type enum: 'standard', 'corporate', 'child', 'master'
    - Add assigned_to field to bookings for job assignments
    - Update all RLS policies to use new naming

  2. Security
    - Corporate accounts can only view/manage their child accounts
    - Child accounts can only view jobs assigned to them
    - Master admin retains full control
    - Standard users unchanged
*/

-- Add account_type enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_type') THEN
    CREATE TYPE account_type AS ENUM ('standard', 'corporate', 'child', 'master');
  END IF;
END $$;

-- Add new columns to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'account_type'
  ) THEN
    ALTER TABLE profiles ADD COLUMN account_type account_type DEFAULT 'standard' NOT NULL;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'parent_account_id'
  ) THEN
    ALTER TABLE profiles ADD COLUMN parent_account_id uuid REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_corporate_account'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_corporate_account boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Migrate existing admin accounts to corporate accounts
UPDATE profiles
SET 
  is_corporate_account = COALESCE(is_admin, false),
  account_type = CASE 
    WHEN COALESCE(is_master_admin, false) THEN 'master'::account_type
    WHEN COALESCE(is_admin, false) THEN 'corporate'::account_type
    ELSE 'standard'::account_type
  END;

-- Add assigned_to field to bookings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'assigned_to'
  ) THEN
    ALTER TABLE bookings ADD COLUMN assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_parent_account ON profiles(parent_account_id);
CREATE INDEX IF NOT EXISTS idx_profiles_account_type ON profiles(account_type);
CREATE INDEX IF NOT EXISTS idx_bookings_assigned_to ON bookings(assigned_to);

-- Helper function to check if user is corporate account
CREATE OR REPLACE FUNCTION is_corporate_account()
RETURNS boolean
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
DECLARE
  user_account_type account_type;
BEGIN
  SELECT account_type INTO user_account_type
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN user_account_type = 'corporate';
END;
$$;

GRANT EXECUTE ON FUNCTION is_corporate_account() TO authenticated;

-- Helper function to check if user is child account
CREATE OR REPLACE FUNCTION is_child_account()
RETURNS boolean
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
DECLARE
  user_account_type account_type;
BEGIN
  SELECT account_type INTO user_account_type
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN user_account_type = 'child';
END;
$$;

GRANT EXECUTE ON FUNCTION is_child_account() TO authenticated;

-- Drop old policies
DROP POLICY IF EXISTS "Master admin can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Master admin can insert profiles" ON profiles;

-- Master admin policies for profiles
CREATE POLICY "Master admin can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (is_master_admin());

CREATE POLICY "Master admin can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_master_admin())
  WITH CHECK (is_master_admin());

CREATE POLICY "Master admin can insert all profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (is_master_admin());

-- Corporate account can view their child accounts
CREATE POLICY "Corporate accounts can view their child accounts"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    parent_account_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.account_type = 'corporate'
    )
  );

-- Corporate account can insert child accounts
CREATE POLICY "Corporate accounts can insert child accounts"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    is_corporate_account()
  );

-- Corporate account can update their child accounts
CREATE POLICY "Corporate accounts can update their child accounts"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    parent_account_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.account_type = 'corporate'
    )
  )
  WITH CHECK (
    parent_account_id = auth.uid()
  );

-- Corporate account can delete their child accounts
CREATE POLICY "Corporate accounts can delete their child accounts"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    parent_account_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.account_type = 'corporate'
    )
  );

-- Corporate accounts can assign bookings
CREATE POLICY "Corporate accounts can assign bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    owner_id = auth.uid() AND
    is_corporate_account()
  )
  WITH CHECK (
    owner_id = auth.uid()
  );

-- Child accounts can view assigned bookings
CREATE POLICY "Child accounts can view assigned bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    is_child_account()
  );

-- Child accounts can update assigned bookings
CREATE POLICY "Child accounts can update assigned bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (
    assigned_to = auth.uid() AND
    is_child_account()
  )
  WITH CHECK (
    assigned_to = auth.uid()
  );