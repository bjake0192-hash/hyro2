/*
  # Add Minimum Lead Time to Listings

  1. Changes to listings table
    - Add minimum_lead_time_days (integer) - minimum days before booking required
      - Valid values: 1, 2, 3, 4, 5, 6, 7 (1 week), 14 (2 weeks)
      - Default: 0 (no minimum, same-day allowed if allow_same_day_booking is true)
    - When allow_same_day_booking is false, this field determines how far in advance bookings must be made

  2. Notes
    - This works in conjunction with allow_same_day_booking
    - If allow_same_day_booking is true, minimum_lead_time_days is ignored
    - If allow_same_day_booking is false, minimum_lead_time_days sets the minimum advance booking period
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'minimum_lead_time_days'
  ) THEN
    ALTER TABLE listings ADD COLUMN minimum_lead_time_days integer DEFAULT 0 NOT NULL CHECK (minimum_lead_time_days >= 0);
  END IF;
END $$;