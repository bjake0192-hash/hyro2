/*
  # Fix Admin Profile Update Policy

  1. Changes
    - Drop the existing "Admins can update all profiles" policy
    - Recreate it with both USING and WITH CHECK clauses
    - This allows admins to update all profile fields including is_admin

  2. Security
    - Admins can update any profile field
    - WITH CHECK clause ensures the policy applies to the data being written
    - Regular users can still only update their own profiles (existing policy)
*/

-- Drop the existing admin update policy
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;

-- Recreate with WITH CHECK clause
CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());