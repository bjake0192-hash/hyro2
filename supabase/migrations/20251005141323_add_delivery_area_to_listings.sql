/*
  # Add Delivery Area to Listings

  1. Changes
    - Add `delivery_area` column to listings table to specify availability zones
    - Options: 'local_30' (30 miles), 'local_50' (50 miles), 'regional_100' (100 miles), 'nationwide'
    - Default to 'local_30' for new listings

  2. Notes
    - Allows vendors to specify how far they're willing to deliver/make available
    - Helps filter search results based on user location and vendor availability
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'listings' AND column_name = 'delivery_area'
  ) THEN
    ALTER TABLE listings ADD COLUMN delivery_area text DEFAULT 'local_30';
  END IF;
END $$;
