/*
  # Fix business assets storage RLS policy

  1. Changes
    - Drop the problematic "Users can upload their own logos" policy
    - Create a new policy with proper WITH CHECK clause
    - Ensure users can only upload files with their user ID in the filename

  2. Security
    - Users can only upload files that start with their user ID
    - Files must be in the logos folder
*/

-- Drop the old policy
DROP POLICY IF EXISTS "Users can upload their own logos" ON storage.objects;

-- Create a new policy with proper validation
CREATE POLICY "Users can upload their own logos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'business-assets' 
    AND (storage.foldername(name))[1] = 'logos'
    AND (auth.uid())::text = split_part(storage.filename(name), '-', 1)
  );
