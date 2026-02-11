/*
  # Create Storage Bucket for Business Assets

  1. Changes
    - Create a new storage bucket called 'business-assets' for business logos
    - Set the bucket to be publicly accessible for reading
    - Add RLS policies to allow authenticated users to upload their own logos
  
  2. Security
    - Users can only upload files with their own user ID in the path
    - All users can read files (logos are public)
*/

-- Create the business-assets bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('business-assets', 'business-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can upload their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view logos" ON storage.objects;

-- Allow authenticated users to upload their own logos
CREATE POLICY "Users can upload their own logos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'business-assets' AND
  (storage.foldername(name))[1] = 'logos' AND
  auth.uid()::text = split_part(name, '-', 1)
);

-- Allow authenticated users to update their own logos
CREATE POLICY "Users can update their own logos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'business-assets' AND
  (storage.foldername(name))[1] = 'logos' AND
  auth.uid()::text = split_part((storage.filename(name)), '-', 1)
);

-- Allow authenticated users to delete their own logos
CREATE POLICY "Users can delete their own logos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'business-assets' AND
  (storage.foldername(name))[1] = 'logos' AND
  auth.uid()::text = split_part((storage.filename(name)), '-', 1)
);

-- Allow everyone to read logos (since they're public)
CREATE POLICY "Anyone can view logos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'business-assets');
