/*
  # Add Special Circumstances and Booking Options to Listings

  1. Changes to listings table
    - Add requires_special_circumstances (boolean) - whether item needs driver/operator/certification
    - Add special_circumstances_type (text) - type: driver, operator, certification
    - Add allow_same_day_booking (boolean) - whether same-day booking is allowed
    - Add commission_rate (decimal) - commission rate (default 0.10 for 10%)

  2. Changes to bookings table
    - Add certification_image_url (text) - URL to certification photo if required
    - Add certification_uploaded (boolean) - whether client has uploaded certification

  3. Notes
    - Commission rate stored at booking time to preserve historical accuracy
    - Certification requirements handled at checkout
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'requires_special_circumstances'
  ) THEN
    ALTER TABLE listings ADD COLUMN requires_special_circumstances boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'special_circumstances_type'
  ) THEN
    ALTER TABLE listings ADD COLUMN special_circumstances_type text CHECK (special_circumstances_type IN ('driver', 'operator', 'certification', NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'allow_same_day_booking'
  ) THEN
    ALTER TABLE listings ADD COLUMN allow_same_day_booking boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'commission_rate'
  ) THEN
    ALTER TABLE listings ADD COLUMN commission_rate decimal(4, 3) DEFAULT 0.100 NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'certification_image_url'
  ) THEN
    ALTER TABLE bookings ADD COLUMN certification_image_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'certification_uploaded'
  ) THEN
    ALTER TABLE bookings ADD COLUMN certification_uploaded boolean DEFAULT false NOT NULL;
  END IF;
END $$;
