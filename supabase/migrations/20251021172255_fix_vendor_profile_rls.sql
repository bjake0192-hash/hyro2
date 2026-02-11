/*
  # Fix vendor profile RLS infinite recursion

  1. Changes
    - Drop the problematic "Users can view vendor profiles" policy
    - Create a new policy that allows viewing profiles without causing recursion
    - Use a simpler approach: allow authenticated users to view profiles that have public visibility
  
  2. Security
    - Users can view their own profile
    - Authenticated users can view profiles of users who have active listings (without recursion)
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view vendor profiles" ON profiles;

-- Create a better policy that doesn't cause recursion
-- Allow authenticated users to view profiles of listing owners
CREATE POLICY "Authenticated users can view vendor profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT DISTINCT owner_id 
      FROM listings 
      WHERE status = 'active'
    )
  );
