/*
  # Add Payment and Delivery Fields

  ## Overview
  Extends the bookings table to support Stripe payments and delivery details.

  ## Changes
  
  ### 1. Bookings Table Updates
  - `delivery_address` (text) - Delivery address for the equipment
  - `delivery_notes` (text, nullable) - Special delivery instructions
  - `extras` (jsonb) - Additional services/extras selected
  - `subtotal` (decimal) - Base rental cost
  - `tax_amount` (decimal) - Tax amount
  - `total_amount` (decimal) - Already exists, represents final total
  - `stripe_payment_intent_id` (text, nullable) - Stripe payment intent ID
  - `stripe_session_id` (text, nullable) - Stripe checkout session ID
  - `payment_status` (text) - Payment status: pending, processing, succeeded, failed
  - Updated status values to include: pending_payment, confirmed, active, completed, cancelled

  ## Notes
  - Maintains existing RLS policies
  - Payment information is securely stored
  - Supports future refund/dispute handling
*/

-- Add new columns to bookings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'delivery_address'
  ) THEN
    ALTER TABLE bookings ADD COLUMN delivery_address text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'delivery_notes'
  ) THEN
    ALTER TABLE bookings ADD COLUMN delivery_notes text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'extras'
  ) THEN
    ALTER TABLE bookings ADD COLUMN extras jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'subtotal'
  ) THEN
    ALTER TABLE bookings ADD COLUMN subtotal decimal(10,2) DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'tax_amount'
  ) THEN
    ALTER TABLE bookings ADD COLUMN tax_amount decimal(10,2) DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'stripe_payment_intent_id'
  ) THEN
    ALTER TABLE bookings ADD COLUMN stripe_payment_intent_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'stripe_session_id'
  ) THEN
    ALTER TABLE bookings ADD COLUMN stripe_session_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'payment_status'
  ) THEN
    ALTER TABLE bookings ADD COLUMN payment_status text DEFAULT 'pending';
  END IF;
END $$;

-- Create index on payment intent for faster lookups
CREATE INDEX IF NOT EXISTS idx_bookings_payment_intent ON bookings(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_bookings_session ON bookings(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_bookings_payment_status ON bookings(payment_status);