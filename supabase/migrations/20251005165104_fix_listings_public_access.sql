/*
  # Fix public access to active listings

  1. Changes
    - Drop existing restrictive SELECT policy for listings
    - Create new policy allowing anonymous users to view active listings
    - Maintain owner ability to view their own listings regardless of status
  
  2. Security
    - Public users can only view active listings
    - Authenticated owners can view all their own listings
    - All other operations (insert, update, delete) remain authenticated-only
*/

DROP POLICY IF EXISTS "Anyone can view active listings" ON listings;

CREATE POLICY "Public can view active listings"
  ON listings
  FOR SELECT
  TO public
  USING (status = 'active' OR (auth.uid() IS NOT NULL AND owner_id = auth.uid()));
