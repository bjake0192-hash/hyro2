/*
  # Add customer details to bookings

  1. Changes
    - Add `customer_name` column to bookings table
    - Add `customer_company` column to bookings table (optional)
    - Add `customer_vat_number` column to bookings table (optional)
    - Add `customer_phone` column to bookings table
    - Add `customer_email` column to bookings table
  
  2. Notes
    - These fields store customer billing information at time of booking
    - VAT number is optional for non-business customers
    - Company is optional for individual customers
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_name'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_name text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_company'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_company text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_vat_number'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_vat_number text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_phone'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_phone text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'customer_email'
  ) THEN
    ALTER TABLE bookings ADD COLUMN customer_email text;
  END IF;
END $$;
