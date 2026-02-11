/*
  # Create Public Statistics Functions

  1. New Functions
    - `get_public_stats()` - Returns public platform statistics
      - Total active listings count
      - Total users count
      - Total bookings count
      - These functions run with SECURITY DEFINER to bypass RLS

  2. Security
    - Functions are available to anonymous and authenticated users
    - Returns only aggregate counts, no personal data
    - SECURITY DEFINER allows counting without exposing individual records
*/

-- Function to get public platform statistics
CREATE OR REPLACE FUNCTION get_public_stats()
RETURNS json
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
DECLARE
  active_listings_count integer;
  total_users_count integer;
  total_bookings_count integer;
BEGIN
  -- Count active listings
  SELECT COUNT(*) INTO active_listings_count
  FROM listings
  WHERE status = 'active';

  -- Count all users
  SELECT COUNT(*) INTO total_users_count
  FROM profiles;

  -- Count all bookings
  SELECT COUNT(*) INTO total_bookings_count
  FROM bookings;

  -- Return as JSON
  RETURN json_build_object(
    'active_listings', active_listings_count,
    'total_users', total_users_count,
    'total_bookings', total_bookings_count
  );
END;
$$;

-- Grant execute permission to everyone
GRANT EXECUTE ON FUNCTION get_public_stats() TO anon, authenticated;
