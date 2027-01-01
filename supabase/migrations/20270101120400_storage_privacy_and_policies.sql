/*
  Make sensitive buckets private and tighten object policies.
  listing-images and social-media-media stay public.
  Public logo/profile/accreditation folders remain readable so marketplace images still work
  via signed URLs or authenticated download.
*/

UPDATE storage.buckets
SET public = false
WHERE id IN ('after-action-reports', 'business-assets');

UPDATE storage.buckets
SET public = true
WHERE id IN ('listing-images', 'social-media-media');

-- Drop overly broad policies.
DROP POLICY IF EXISTS "Anyone can upload resumes" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete resumes" ON storage.objects;
DROP POLICY IF EXISTS "Users can update resumes" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload report photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view report photos" ON storage.objects;
DROP POLICY IF EXISTS "Vendors can delete their report photos" ON storage.objects;
DROP POLICY IF EXISTS "Vendors can upload AAR PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Vendors can upload AAR photos" ON storage.objects;

-- Public marketplace images inside the now-private business-assets bucket.
CREATE POLICY "Public can view business logos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] IN ('logos', 'profile-photos', 'accreditations')
  );

-- Insurance and certifications: owner or staff.
CREATE POLICY "Users can view own insurance files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'insurance'
    AND (
      (storage.foldername(name))[2] = auth.uid()::text
      OR public.is_staff()
    )
  );

CREATE POLICY "Users can view own certification files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'certifications'
    AND (
      (storage.foldername(name))[2] = auth.uid()::text
      OR public.is_staff()
    )
  );

-- Resumes: anyone may upload a new application file; only staff can read/change/delete.
CREATE POLICY "Anyone can upload resumes"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'resumes'
  );

CREATE POLICY "Staff can view resumes"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'resumes'
    AND public.is_staff()
  );

CREATE POLICY "Staff can update resumes"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'resumes'
    AND public.is_staff()
  )
  WITH CHECK (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'resumes'
    AND public.is_staff()
  );

CREATE POLICY "Staff can delete resumes"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND (storage.foldername(name))[1] = 'resumes'
    AND public.is_staff()
  );

-- After-action reports: booking participants and staff.
CREATE POLICY "Participants can upload AAR files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'after-action-reports'
    AND (
      public.is_staff()
      OR EXISTS (
        SELECT 1 FROM bookings
        WHERE bookings.id::text = (storage.foldername(name))[1]
          AND (bookings.owner_id = auth.uid() OR bookings.assigned_to = auth.uid())
      )
      OR (
        (storage.foldername(name))[1] = 'reports'
        AND EXISTS (
          SELECT 1 FROM bookings
          WHERE bookings.id::text = (storage.foldername(name))[2]
            AND (bookings.owner_id = auth.uid() OR bookings.assigned_to = auth.uid() OR public.is_staff())
        )
      )
    )
  );

CREATE POLICY "Participants can view AAR files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'after-action-reports'
    AND (
      public.is_staff()
      OR EXISTS (
        SELECT 1 FROM bookings
        WHERE bookings.id::text = (storage.foldername(name))[1]
          AND (
            bookings.owner_id = auth.uid()
            OR bookings.renter_id = auth.uid()
            OR bookings.assigned_to = auth.uid()
          )
      )
      OR (
        (storage.foldername(name))[1] = 'reports'
        AND EXISTS (
          SELECT 1 FROM bookings
          WHERE bookings.id::text = (storage.foldername(name))[2]
            AND (
              bookings.owner_id = auth.uid()
              OR bookings.renter_id = auth.uid()
              OR bookings.assigned_to = auth.uid()
            )
        )
      )
    )
  );

CREATE POLICY "Owners can delete AAR files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'after-action-reports'
    AND (
      public.is_staff()
      OR EXISTS (
        SELECT 1 FROM bookings
        WHERE bookings.id::text = (storage.foldername(name))[1]
          AND (bookings.owner_id = auth.uid() OR bookings.assigned_to = auth.uid())
      )
      OR (
        (storage.foldername(name))[1] = 'reports'
        AND EXISTS (
          SELECT 1 FROM bookings
          WHERE bookings.id::text = (storage.foldername(name))[2]
            AND (bookings.owner_id = auth.uid() OR bookings.assigned_to = auth.uid())
        )
      )
    )
  );
