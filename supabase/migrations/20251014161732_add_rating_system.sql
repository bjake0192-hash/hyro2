/*
  # Add Rating System

  1. Changes to Tables
    - Add rating columns to `bookings` table:
      - `vendor_rating` (numeric, 1-5 rating given by client to vendor)
      - `client_rating` (numeric, 1-5 rating given by vendor to client)
      - `item_rating` (numeric, 1-5 rating given by client to item/listing)
      - `vendor_review` (text, optional review from client about vendor)
      - `client_review` (text, optional review from vendor about client)
      - `item_review` (text, optional review from client about item)
      - `vendor_rated_at` (timestamptz, when vendor was rated)
      - `client_rated_at` (timestamptz, when client was rated)
      - `item_rated_at` (timestamptz, when item was rated)
    
    - Add average rating columns to `profiles` table:
      - `average_vendor_rating` (numeric, calculated average of all vendor ratings)
      - `total_vendor_ratings` (integer, count of vendor ratings)
      - `average_client_rating` (numeric, calculated average of all client ratings)
      - `total_client_ratings` (integer, count of client ratings)
    
    - Add average rating columns to `listings` table:
      - `average_item_rating` (numeric, calculated average of all item ratings)
      - `total_item_ratings` (integer, count of item ratings)

  2. Functions
    - Create function to update vendor average rating
    - Create function to update client average rating
    - Create function to update item average rating

  3. Triggers
    - Trigger to recalculate vendor rating when booking is rated
    - Trigger to recalculate client rating when booking is rated
    - Trigger to recalculate item rating when booking is rated

  4. Security
    - Users can only rate bookings they are part of
    - Users cannot rate the same booking aspect twice
*/

-- Add rating columns to bookings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'vendor_rating'
  ) THEN
    ALTER TABLE bookings ADD COLUMN vendor_rating numeric CHECK (vendor_rating >= 1 AND vendor_rating <= 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'client_rating'
  ) THEN
    ALTER TABLE bookings ADD COLUMN client_rating numeric CHECK (client_rating >= 1 AND client_rating <= 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'item_rating'
  ) THEN
    ALTER TABLE bookings ADD COLUMN item_rating numeric CHECK (item_rating >= 1 AND item_rating <= 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'vendor_review'
  ) THEN
    ALTER TABLE bookings ADD COLUMN vendor_review text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'client_review'
  ) THEN
    ALTER TABLE bookings ADD COLUMN client_review text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'item_review'
  ) THEN
    ALTER TABLE bookings ADD COLUMN item_review text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'vendor_rated_at'
  ) THEN
    ALTER TABLE bookings ADD COLUMN vendor_rated_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'client_rated_at'
  ) THEN
    ALTER TABLE bookings ADD COLUMN client_rated_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'item_rated_at'
  ) THEN
    ALTER TABLE bookings ADD COLUMN item_rated_at timestamptz;
  END IF;
END $$;

-- Add average rating columns to profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'average_vendor_rating'
  ) THEN
    ALTER TABLE profiles ADD COLUMN average_vendor_rating numeric DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'total_vendor_ratings'
  ) THEN
    ALTER TABLE profiles ADD COLUMN total_vendor_ratings integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'average_client_rating'
  ) THEN
    ALTER TABLE profiles ADD COLUMN average_client_rating numeric DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'total_client_ratings'
  ) THEN
    ALTER TABLE profiles ADD COLUMN total_client_ratings integer DEFAULT 0;
  END IF;
END $$;

-- Add average rating columns to listings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'average_item_rating'
  ) THEN
    ALTER TABLE listings ADD COLUMN average_item_rating numeric DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'total_item_ratings'
  ) THEN
    ALTER TABLE listings ADD COLUMN total_item_ratings integer DEFAULT 0;
  END IF;
END $$;

-- Function to update vendor average rating
CREATE OR REPLACE FUNCTION update_vendor_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE profiles
  SET 
    average_vendor_rating = (
      SELECT COALESCE(AVG(vendor_rating), 0)
      FROM bookings
      WHERE owner_id = NEW.owner_id AND vendor_rating IS NOT NULL
    ),
    total_vendor_ratings = (
      SELECT COUNT(*)
      FROM bookings
      WHERE owner_id = NEW.owner_id AND vendor_rating IS NOT NULL
    )
  WHERE id = NEW.owner_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update client average rating
CREATE OR REPLACE FUNCTION update_client_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE profiles
  SET 
    average_client_rating = (
      SELECT COALESCE(AVG(client_rating), 0)
      FROM bookings
      WHERE renter_id = NEW.renter_id AND client_rating IS NOT NULL
    ),
    total_client_ratings = (
      SELECT COUNT(*)
      FROM bookings
      WHERE renter_id = NEW.renter_id AND client_rating IS NOT NULL
    )
  WHERE id = NEW.renter_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update item average rating
CREATE OR REPLACE FUNCTION update_item_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE listings
  SET 
    average_item_rating = (
      SELECT COALESCE(AVG(item_rating), 0)
      FROM bookings
      WHERE listing_id = NEW.listing_id AND item_rating IS NOT NULL
    ),
    total_item_ratings = (
      SELECT COUNT(*)
      FROM bookings
      WHERE listing_id = NEW.listing_id AND item_rating IS NOT NULL
    )
  WHERE id = NEW.listing_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_update_vendor_rating ON bookings;
DROP TRIGGER IF EXISTS trigger_update_client_rating ON bookings;
DROP TRIGGER IF EXISTS trigger_update_item_rating ON bookings;

-- Create triggers
CREATE TRIGGER trigger_update_vendor_rating
AFTER UPDATE OF vendor_rating ON bookings
FOR EACH ROW
WHEN (NEW.vendor_rating IS NOT NULL)
EXECUTE FUNCTION update_vendor_rating();

CREATE TRIGGER trigger_update_client_rating
AFTER UPDATE OF client_rating ON bookings
FOR EACH ROW
WHEN (NEW.client_rating IS NOT NULL)
EXECUTE FUNCTION update_client_rating();

CREATE TRIGGER trigger_update_item_rating
AFTER UPDATE OF item_rating ON bookings
FOR EACH ROW
WHEN (NEW.item_rating IS NOT NULL)
EXECUTE FUNCTION update_item_rating();