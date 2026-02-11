/*
  # Add Stripe Connect Fields to Profiles

  1. New Columns
    - stripe_connect_account_id - Stripe Connect account ID
    - stripe_connect_account_status - Account status (pending, active, restricted, rejected)
    - stripe_connect_onboarding_complete - Whether onboarding is complete
    - stripe_connect_payouts_enabled - Whether payouts are enabled
    - stripe_connect_charges_enabled - Whether charges are enabled

  2. Indexes
    - Index on stripe_connect_account_id for lookups
    - Index on stripe_connect_account_status for filtering
*/

-- Add Stripe Connect fields to profiles table
DO $$
BEGIN
  -- Add stripe_connect_account_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'stripe_connect_account_id'
  ) THEN
    ALTER TABLE profiles ADD COLUMN stripe_connect_account_id TEXT;
  END IF;

  -- Add stripe_connect_account_status
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'stripe_connect_account_status'
  ) THEN
    ALTER TABLE profiles ADD COLUMN stripe_connect_account_status TEXT DEFAULT 'pending';
  END IF;

  -- Add stripe_connect_onboarding_complete
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'stripe_connect_onboarding_complete'
  ) THEN
    ALTER TABLE profiles ADD COLUMN stripe_connect_onboarding_complete BOOLEAN DEFAULT FALSE;
  END IF;

  -- Add stripe_connect_payouts_enabled
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'stripe_connect_payouts_enabled'
  ) THEN
    ALTER TABLE profiles ADD COLUMN stripe_connect_payouts_enabled BOOLEAN DEFAULT FALSE;
  END IF;

  -- Add stripe_connect_charges_enabled
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'stripe_connect_charges_enabled'
  ) THEN
    ALTER TABLE profiles ADD COLUMN stripe_connect_charges_enabled BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- Create indexes for Stripe Connect fields
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_connect_account_id 
  ON profiles(stripe_connect_account_id) 
  WHERE stripe_connect_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_connect_account_status 
  ON profiles(stripe_connect_account_status) 
  WHERE stripe_connect_account_status IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN profiles.stripe_connect_account_id IS 'Stripe Connect Express account ID (acct_xxx)';
COMMENT ON COLUMN profiles.stripe_connect_account_status IS 'Stripe Connect account status: pending, active, restricted, rejected';
COMMENT ON COLUMN profiles.stripe_connect_onboarding_complete IS 'Whether the vendor has completed Stripe onboarding';
COMMENT ON COLUMN profiles.stripe_connect_payouts_enabled IS 'Whether payouts are enabled for this account';
COMMENT ON COLUMN profiles.stripe_connect_charges_enabled IS 'Whether charges are enabled for this account';

