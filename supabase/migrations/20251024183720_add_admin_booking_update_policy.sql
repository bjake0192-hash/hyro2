/*
  # Add Admin Booking Update Policy

  1. Changes
    - Add RLS policy to allow admins to update any booking status
    - This enables admins to mark bookings as completed or cancelled from the admin dashboard

  2. Security
    - Only users with is_admin = true can update bookings
    - This is a restrictive policy that requires admin privileges
*/

CREATE POLICY "Admins can update any booking"
  ON bookings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );