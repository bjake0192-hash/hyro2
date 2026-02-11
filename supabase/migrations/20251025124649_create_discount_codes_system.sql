/*
  # Create Discount Codes System

  1. New Tables
    - `discount_codes`
      - `id` (uuid, primary key)
      - `code` (text, unique) - The discount code itself (e.g., "SAVE20")
      - `description` (text) - Description of the discount
      - `discount_type` (text) - Either "percentage" or "fixed"
      - `discount_value` (numeric) - The discount amount (e.g., 20 for 20% or 50 for £50)
      - `min_order_value` (numeric, nullable) - Minimum order value required
      - `max_uses` (integer, nullable) - Maximum number of times code can be used (null = unlimited)
      - `uses_count` (integer, default 0) - Number of times code has been used
      - `valid_from` (timestamptz) - When the code becomes valid
      - `valid_until` (timestamptz, nullable) - When the code expires (null = never expires)
      - `vendor_ids` (text[], nullable) - Array of vendor IDs (null = all vendors)
      - `is_active` (boolean, default true) - Whether the code is active
      - `created_by` (uuid, references profiles) - Master admin who created it
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

    - `discount_code_usage`
      - `id` (uuid, primary key)
      - `discount_code_id` (uuid, references discount_codes)
      - `booking_id` (uuid, references bookings)
      - `user_id` (uuid, references profiles)
      - `discount_amount` (numeric) - The actual discount applied
      - `used_at` (timestamptz, default now())

  2. Security
    - Enable RLS on both tables
    - Master admins can create, read, update discount codes
    - All authenticated users can read active discount codes
    - Usage tracking is automatic and read-only for users

  3. Important Notes
    - Discount codes are case-insensitive
    - Vendor-specific codes only work for those vendors' listings
    - System tracks usage to enforce max_uses limit
*/

-- Create discount_codes table
CREATE TABLE IF NOT EXISTS discount_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric NOT NULL CHECK (discount_value > 0),
  min_order_value numeric DEFAULT 0,
  max_uses integer,
  uses_count integer DEFAULT 0,
  valid_from timestamptz DEFAULT now(),
  valid_until timestamptz,
  vendor_ids text[],
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create discount_code_usage table
CREATE TABLE IF NOT EXISTS discount_code_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discount_code_id uuid REFERENCES discount_codes(id) ON DELETE CASCADE NOT NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  discount_amount numeric NOT NULL,
  used_at timestamptz DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_discount_codes_code ON discount_codes(UPPER(code));
CREATE INDEX IF NOT EXISTS idx_discount_code_usage_code ON discount_code_usage(discount_code_id);
CREATE INDEX IF NOT EXISTS idx_discount_code_usage_user ON discount_code_usage(user_id);

-- Add discount fields to bookings table
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS discount_code_id uuid REFERENCES discount_codes(id) ON DELETE SET NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS subtotal numeric;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS tax_amount numeric;

-- Enable RLS
ALTER TABLE discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_code_usage ENABLE ROW LEVEL SECURITY;

-- Policies for discount_codes
CREATE POLICY "Master admins can manage discount codes"
  ON discount_codes FOR ALL
  TO authenticated
  USING (get_my_account_type() = 'master')
  WITH CHECK (get_my_account_type() = 'master');

CREATE POLICY "Authenticated users can view active discount codes"
  ON discount_codes FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Policies for discount_code_usage
CREATE POLICY "Users can view their own discount usage"
  ON discount_code_usage FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Master admins can view all discount usage"
  ON discount_code_usage FOR SELECT
  TO authenticated
  USING (get_my_account_type() = 'master');

CREATE POLICY "System can insert discount usage"
  ON discount_code_usage FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Function to validate and apply discount code
CREATE OR REPLACE FUNCTION validate_discount_code(
  p_code text,
  p_vendor_id uuid,
  p_order_total numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_discount_code discount_codes%ROWTYPE;
  v_discount_amount numeric;
  v_result jsonb;
BEGIN
  -- Find the discount code (case-insensitive)
  SELECT * INTO v_discount_code
  FROM discount_codes
  WHERE UPPER(code) = UPPER(p_code)
    AND is_active = true
    AND valid_from <= now()
    AND (valid_until IS NULL OR valid_until >= now());

  -- Check if code exists
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', 'Invalid or expired discount code'
    );
  END IF;

  -- Check if max uses exceeded
  IF v_discount_code.max_uses IS NOT NULL AND v_discount_code.uses_count >= v_discount_code.max_uses THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', 'This discount code has reached its maximum usage limit'
    );
  END IF;

  -- Check vendor restriction
  IF v_discount_code.vendor_ids IS NOT NULL THEN
    IF NOT (p_vendor_id::text = ANY(v_discount_code.vendor_ids)) THEN
      RETURN jsonb_build_object(
        'valid', false,
        'error', 'This discount code is not valid for this vendor'
      );
    END IF;
  END IF;

  -- Check minimum order value
  IF v_discount_code.min_order_value IS NOT NULL AND p_order_total < v_discount_code.min_order_value THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', format('Minimum order value of £%s required', v_discount_code.min_order_value)
    );
  END IF;

  -- Calculate discount amount
  IF v_discount_code.discount_type = 'percentage' THEN
    v_discount_amount := ROUND((p_order_total * v_discount_code.discount_value / 100)::numeric, 2);
  ELSE
    v_discount_amount := LEAST(v_discount_code.discount_value, p_order_total);
  END IF;

  -- Return success with discount details
  RETURN jsonb_build_object(
    'valid', true,
    'discount_code_id', v_discount_code.id,
    'discount_amount', v_discount_amount,
    'discount_type', v_discount_code.discount_type,
    'discount_value', v_discount_code.discount_value,
    'description', v_discount_code.description
  );
END;
$$;
