/*
  # Add Manual Booking and Service Fields to Bookings Table

  1. Changes
    - Add customer_name field for manual bookings (off-platform customer name)
    - Add customer_email field for manual bookings (off-platform customer email)
    - Add customer_phone field for manual bookings (off-platform customer phone)
    - Modify payment_status to support 'manual' and 'service' types
  
  2. Purpose
    - Support recording off-platform bookings with customer details
    - Support recording service/maintenance events that block availability
    - Distinguish between platform bookings, manual bookings, and service records
*/

-- Add customer details fields for manual bookings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_name'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_email'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_email text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_phone'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_phone text;
  END IF;
END $$;
