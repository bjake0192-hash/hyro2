/*
  # Add Vendor and Client Account Types

  1. Changes
    - Add 'vendor' and 'client' values to account_type enum
    - Rename 'standard' to 'client' for existing users
    - Set is_business users to 'vendor' type

  2. Account Type Hierarchy
    - master: Master admin with full system access
    - corporate: Can create child accounts and assign jobs
    - child: Limited access, only sees assigned jobs
    - vendor: Business users with listings (old is_business=true)
    - client: Regular users who rent equipment (old is_business=false)

  3. Security
    - Maintain existing RLS policies
    - Vendor and client types work like old standard accounts
*/

-- Add new enum values
ALTER TYPE account_type ADD VALUE IF NOT EXISTS 'vendor';
ALTER TYPE account_type ADD VALUE IF NOT EXISTS 'client';

-- Update existing users based on is_business flag
UPDATE profiles
SET account_type = 'vendor'
WHERE is_business = true AND account_type = 'standard';

UPDATE profiles
SET account_type = 'client'
WHERE is_business = false AND account_type = 'standard';

-- For any remaining standard accounts without is_business set
UPDATE profiles
SET account_type = 'client'
WHERE account_type = 'standard';