/*
  # Calculate Platform Fees for Bookings

  1. Changes
    - Update existing bookings to calculate platform_fee_amount based on total_amount
    - Create trigger to automatically calculate platform fees on new bookings
    - Create function to calculate platform fee amount

  2. Calculation
    - Platform fee = (total_amount * platform_fee_percentage) / 100
*/

-- Update existing bookings to calculate platform fees
UPDATE bookings
SET platform_fee_amount = (total_amount * platform_fee_percentage / 100)
WHERE platform_fee_amount = 0 OR platform_fee_amount IS NULL;

-- Create function to automatically calculate platform fee
CREATE OR REPLACE FUNCTION calculate_platform_fee()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate platform fee amount based on percentage
  NEW.platform_fee_amount := (NEW.total_amount * NEW.platform_fee_percentage / 100);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to calculate platform fee on insert or update
DROP TRIGGER IF EXISTS calculate_platform_fee_trigger ON bookings;
CREATE TRIGGER calculate_platform_fee_trigger
  BEFORE INSERT OR UPDATE OF total_amount, platform_fee_percentage
  ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION calculate_platform_fee();