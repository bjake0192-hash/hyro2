/*
  # Add INSERT Policy and Function for Notifications

  1. Changes
    - Add INSERT policy to allow users to create notifications for themselves
    - Create a SECURITY DEFINER function to allow creating notifications for other users
    - This is needed for after-action reports where vendor needs to notify renter
  
  2. Purpose
    - Enables client-side code to create notifications (e.g., after-action reports)
    - Allows vendors to create notifications for renters when completing bookings
    - Maintains security through controlled function access
*/

-- Add INSERT policy for notifications (users can create their own)
CREATE POLICY "Users can insert own notifications"
  ON notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create function to insert notifications (with SECURITY DEFINER to bypass RLS)
CREATE OR REPLACE FUNCTION create_booking_completion_notifications(
  p_vendor_id uuid,
  p_renter_id uuid,
  p_booking_id uuid,
  p_listing_title text,
  p_has_pdf boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Create notification for vendor
  INSERT INTO notifications (
    user_id,
    type,
    title,
    message,
    related_id,
    is_read
  ) VALUES (
    p_vendor_id,
    'booking_update',
    'Booking Completed',
    CASE 
      WHEN p_has_pdf THEN
        'Your booking for "' || p_listing_title || '" has been marked as complete. The after-action report has been saved to your files.'
      ELSE
        'Your booking for "' || p_listing_title || '" has been marked as complete.'
    END,
    p_booking_id,
    false
  );

  -- Create notification for renter
  INSERT INTO notifications (
    user_id,
    type,
    title,
    message,
    related_id,
    is_read
  ) VALUES (
    p_renter_id,
    'booking_update',
    'Booking Completed',
    CASE 
      WHEN p_has_pdf THEN
        'Your booking for "' || p_listing_title || '" has been completed. The after-action report has been saved to your files.'
      ELSE
        'Your booking for "' || p_listing_title || '" has been completed.'
    END,
    p_booking_id,
    false
  );
END;
$$;

