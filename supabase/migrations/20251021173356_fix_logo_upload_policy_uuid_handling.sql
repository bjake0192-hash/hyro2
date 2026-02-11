/*
  # Fix logo upload policy to handle UUID correctly

  1. Problem
    - The filename format is: {uuid}-{timestamp}.{ext}
    - UUIDs contain dashes, so split_part(filename, '-', 1) only gets first part of UUID
    - Need to extract the full UUID (36 characters) from the filename

  2. Solution
    - Use substring to extract first 36 characters of filename (the UUID length)
    - This will correctly match the user's UUID

  3. Changes
    - Drop and recreate INSERT, UPDATE, and DELETE policies with correct UUID extraction
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can upload their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own logos" ON storage.objects;

-- Recreate INSERT policy with correct UUID extraction
CREATE POLICY "Users can upload their own logos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'business-assets' 
    AND (storage.foldername(name))[1] = 'logos'
    AND (auth.uid())::text = substring(storage.filename(name), 1, 36)
  );

-- Recreate UPDATE policy with correct UUID extraction
CREATE POLICY "Users can update their own logos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'logos'
    AND (auth.uid())::text = substring(storage.filename(name), 1, 36)
  )
  WITH CHECK (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'logos'
    AND (auth.uid())::text = substring(storage.filename(name), 1, 36)
  );

-- Recreate DELETE policy with correct UUID extraction
CREATE POLICY "Users can delete their own logos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'logos'
    AND (auth.uid())::text = substring(storage.filename(name), 1, 36)
  );
