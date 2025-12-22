-- Add pickup_available and pickup_address fields to listings table

-- Check if columns already exist before adding
DO $$ 
BEGIN
  -- Add pickup_available column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'listings' AND column_name = 'pickup_available'
  ) THEN
    ALTER TABLE listings ADD COLUMN pickup_available boolean DEFAULT false;
  END IF;

  -- Add pickup_address column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'listings' AND column_name = 'pickup_address'
  ) THEN
    ALTER TABLE listings ADD COLUMN pickup_address text;
  END IF;
END $$;

