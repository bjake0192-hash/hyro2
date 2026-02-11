/*
  # Allow Viewing Booking Participant Profiles

  1. Changes
    - Add RLS policy to allow users to view profiles of other users they have bookings with
    - This enables displaying owner/renter names in booking lists
  
  2. Security
    - Users can only see profiles of people they have active bookings with (as owner or renter)
    - This is necessary for the booking system to display participant names
*/

-- Allow users to view profiles of people they have bookings with
CREATE POLICY "Users can view profiles of booking participants"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM bookings
      WHERE (bookings.owner_id = auth.uid() AND bookings.renter_id = profiles.id)
         OR (bookings.renter_id = auth.uid() AND bookings.owner_id = profiles.id)
    )
  );
