/*
  # Fix infinite recursion in RLS policies

  1. Problem
    - Profiles policies reference listings table
    - Listings policies reference profiles table
    - This creates circular dependency causing infinite recursion

  2. Solution
    - Simplify profiles policies to not reference other tables
    - Simplify listings policies to avoid profile table joins where possible
    - Use auth.uid() directly instead of querying profiles
    - Make vendor profiles publicly viewable for authenticated users

  3. Changes
    - Drop all problematic policies
    - Recreate simplified policies without circular dependencies
*/

-- Drop all problematic policies on profiles
DROP POLICY IF EXISTS "Authenticated users can view vendor profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- Drop all problematic policies on listings
DROP POLICY IF EXISTS "Users can only view listings in their country" ON listings;
DROP POLICY IF EXISTS "Users can create listings in their country only" ON listings;
DROP POLICY IF EXISTS "Users can update own listings in their country" ON listings;
DROP POLICY IF EXISTS "Public can view listings in detected country" ON listings;
DROP POLICY IF EXISTS "Public can view active listings" ON listings;
DROP POLICY IF EXISTS "Owners can insert own listings" ON listings;
DROP POLICY IF EXISTS "Owners can update own listings" ON listings;
DROP POLICY IF EXISTS "Owners can delete own listings" ON listings;
DROP POLICY IF EXISTS "Admins can view all listings" ON listings;
DROP POLICY IF EXISTS "Admins can update all listings" ON listings;
DROP POLICY IF EXISTS "Admins can delete all listings" ON listings;

-- Recreate PROFILES policies without circular dependencies
CREATE POLICY "Users can view own profile"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Allow authenticated users to view all profiles (needed for vendor profiles)
CREATE POLICY "Authenticated users can view all profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Recreate LISTINGS policies without circular dependencies
CREATE POLICY "Public can view active listings"
  ON listings
  FOR SELECT
  TO public
  USING (status = 'active');

CREATE POLICY "Owners can insert listings"
  ON listings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can update own listings"
  ON listings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can delete own listings"
  ON listings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);
