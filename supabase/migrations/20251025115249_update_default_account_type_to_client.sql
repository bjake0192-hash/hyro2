/*
  # Update Default Account Type to Client

  1. Changes
    - Change default account_type from 'standard' to 'client'
    - Ensure new users default to client account type

  2. Security
    - Maintains existing RLS policies
*/

-- Update the default value for account_type column
ALTER TABLE profiles 
ALTER COLUMN account_type SET DEFAULT 'client';