/*
  # Add increment function for discount code usage

  1. New Function
    - `increment_discount_usage` - Safely increments the uses_count for a discount code
    
  2. Security
    - Function uses SECURITY DEFINER to allow authenticated users to increment
    - Only increments uses_count, no other modifications allowed
*/

-- Create function to increment discount code usage
CREATE OR REPLACE FUNCTION increment_discount_usage(code_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE discount_codes
  SET uses_count = uses_count + 1
  WHERE id = code_id;
END;
$$;
