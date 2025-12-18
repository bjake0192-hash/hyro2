/*
  # Temporarily Drop Booking Participants Policy to Test Recursion

  ## Problem
  - Still experiencing infinite recursion on profiles table
  - Need to identify which policy is causing the issue
  - The "Users can view profiles of booking participants" policy queries bookings table
  - If bookings table policies reference profiles, this could create circular dependency

  ## Solution
  - Drop the booking participants viewing policy temporarily
  - Test if this resolves the recursion
  - If resolved, we'll need to restructure the policy

  ## Changes
  - Drop "Users can view profiles of booking participants" policy
*/

DROP POLICY IF EXISTS "Users can view profiles of booking participants" ON profiles;
