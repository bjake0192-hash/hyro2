/*
  # Add Vendor Cancellation Fields

  1. Changes
    - Add `vendor_cancellation_reason` field to bookings table to store detailed cancellation explanation
    - Add `cancelled_at` timestamp field to track when the booking was cancelled
    - Add `cancelled_by` field to track who cancelled (vendor or client)

  2. Security
    - No changes to RLS policies needed as existing policies cover these fields
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'vendor_cancellation_reason'
  ) THEN
    ALTER TABLE bookings ADD COLUMN vendor_cancellation_reason text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'cancelled_at'
  ) THEN
    ALTER TABLE bookings ADD COLUMN cancelled_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'cancelled_by'
  ) THEN
    ALTER TABLE bookings ADD COLUMN cancelled_by uuid REFERENCES auth.users(id);
  END IF;
END $$;
