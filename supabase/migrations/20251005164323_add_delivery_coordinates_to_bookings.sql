/*
  # Add delivery coordinates to bookings table

  1. Changes
    - Add `delivery_latitude` column to bookings table
    - Add `delivery_longitude` column to bookings table
    
  2. Notes
    - These columns will store the exact coordinates of the delivery location
    - This allows vendors to open the location in Google Maps
    - Coordinates are optional as existing bookings may not have them
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'delivery_latitude'
  ) THEN
    ALTER TABLE bookings ADD COLUMN delivery_latitude numeric;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'delivery_longitude'
  ) THEN
    ALTER TABLE bookings ADD COLUMN delivery_longitude numeric;
  END IF;
END $$;
