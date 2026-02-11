/*
  # Drop Booking Participants Policy to Fix Recursion

  ## Problem
  - Infinite recursion error when users try to log in
  - The "Users can view profiles of booking participants" policy queries bookings table
  - This creates a circular dependency causing the recursion

  ## Solution
  - Drop the "Users can view profiles of booking participants" policy
  - This will allow users to log in successfully
  - Can be recreated later with a non-recursive approach if needed

  ## Changes
  - Drop "Users can view profiles of booking participants" policy from profiles table
*/

DROP POLICY IF EXISTS "Users can view profiles of booking participants" ON profiles;
