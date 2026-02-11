/*
  # Create Social Media Storage Bucket
  
  Creates a storage bucket for social media post media files (images/videos)
*/

-- Create storage bucket for social media media
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'social-media-media',
  'social-media-media',
  true,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for social-media-media bucket
CREATE POLICY "Users can upload their own social media media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'social-media-media' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own social media media"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'social-media-media' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own social media media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'social-media-media' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Public can view social media media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'social-media-media');

