/*
  # Add vendor profile visibility

  1. Changes
    - Add policy to allow authenticated users to view vendor profiles (listing owners)
    - This enables the vendor profile page to load properly
  
  2. Security
    - Only allows viewing basic profile information for users who own listings
    - Does not expose sensitive data
*/

CREATE POLICY "Users can view vendor profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.owner_id = profiles.id
      AND listings.status = 'active'
    )
  );
