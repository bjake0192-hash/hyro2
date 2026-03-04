/*
  # Update Public Statistics Function

  1. Updates `get_public_stats()` to include:
      - active_listings
      - total_users
      - total_bookings
      - total_vendors (NEW)
      - average_satisfaction (NEW)

  2. Security
    - SECURITY DEFINER to bypass RLS
    - Grants execute to anon and authenticated
*/

CREATE OR REPLACE FUNCTION get_public_stats()
RETURNS json
SECURITY DEFINER
LANGUAGE plpgsql
AS $$
DECLARE
  active_listings_count integer;
  total_users_count integer;
  total_bookings_count integer;
  total_vendors_count integer;
  avg_satisfaction integer;
BEGIN
  -- Count active listings
  SELECT COUNT(*) INTO active_listings_count
  FROM listings
  WHERE status = 'active' AND is_deleted = false;

  -- Count all users
  SELECT COUNT(*) INTO total_users_count
  FROM profiles;

  -- Count vendors
  SELECT COUNT(*) INTO total_vendors_count
  FROM profiles
  WHERE account_type = 'vendor';

  -- Count all bookings
  SELECT COUNT(*) INTO total_bookings_count
  FROM bookings;

  -- Calculate average satisfaction (item rating)
  -- Default to 95 if no ratings exist
  SELECT COALESCE(
    ROUND(AVG(item_rating) / 5.0 * 100),
    95
  ) INTO avg_satisfaction
  FROM bookings
  WHERE item_rating IS NOT NULL;

  -- Return as JSON
  RETURN json_build_object(
    'active_listings', active_listings_count,
    'total_users', total_users_count,
    'total_vendors', total_vendors_count,
    'total_bookings', total_bookings_count,
    'satisfaction_rate', avg_satisfaction
  );
END;
$$;

-- Grant execute permission to everyone
GRANT EXECUTE ON FUNCTION get_public_stats() TO anon, authenticated;
