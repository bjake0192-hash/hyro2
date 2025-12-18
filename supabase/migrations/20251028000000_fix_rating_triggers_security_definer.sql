/*
  # Fix Rating Trigger Functions with SECURITY DEFINER

  1. Changes
    - Update rating trigger functions to use SECURITY DEFINER
    - This allows them to bypass RLS when updating profiles and listings
    - Ensures ratings can be saved even when users don't have direct UPDATE permissions on profiles
  
  2. Purpose
    - Fixes "new row violates row-level security policy" error when rating clients/vendors
    - Allows rating system to work correctly for all users
*/

-- Drop existing triggers first
DROP TRIGGER IF EXISTS trigger_update_vendor_rating ON bookings;
DROP TRIGGER IF EXISTS trigger_update_client_rating ON bookings;
DROP TRIGGER IF EXISTS trigger_update_item_rating ON bookings;

-- Function to update vendor average rating (SECURITY DEFINER to bypass RLS)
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to update client average rating (SECURITY DEFINER to bypass RLS)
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to update item average rating (SECURITY DEFINER to bypass RLS)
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate triggers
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

