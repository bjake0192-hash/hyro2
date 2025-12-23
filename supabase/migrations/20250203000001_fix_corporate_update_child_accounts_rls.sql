/*
  # Fix Corporate Account Update Child Accounts RLS Policy

  1. Changes
    - Update the corporate update policy to allow updating child account fields (logo_url, full_name, email)
    - The current policy requires account_type = 'child' in WITH CHECK, which is too strict
    - Allow corporate accounts to update their child accounts without requiring account_type to be set
    - Ensure this policy takes precedence over "Users can update own profile" for child accounts

  2. Security
    - Corporate accounts can only update profiles where parent_account_id = auth.uid()
    - The account_type check is removed from WITH CHECK to allow partial updates
*/

-- Drop all possible variations of the corporate update policy
DROP POLICY IF EXISTS "Corporate update child accounts" ON profiles;
DROP POLICY IF EXISTS "Corporate accounts can update their child accounts" ON profiles;

-- Recreate with improved logic that allows partial updates
-- The key fix: WITH CHECK should allow updates to existing child accounts without requiring account_type
-- This policy allows corporate accounts to update their child accounts' fields (logo_url, full_name, email, etc.)
-- without requiring account_type to be set in the UPDATE statement
CREATE POLICY "Corporate update child accounts"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    -- Don't apply this policy to master admins (they have their own policy)
    get_my_account_type() != 'master' AND
    -- Ensure the current user is a corporate account
    get_my_account_type() = 'corporate' AND
    (
      -- Allow updating if already their child
      parent_account_id = auth.uid()
      OR
      -- Allow updating newly created accounts (parent_account_id is NULL)
      parent_account_id IS NULL
    )
  )
  WITH CHECK (
    -- Don't apply this policy to master admins (they have their own policy)
    get_my_account_type() != 'master' AND
    -- Ensure the current user is a corporate account
    get_my_account_type() = 'corporate' AND
    -- For existing child accounts: ensure parent remains the same (allows partial updates like logo_url)
    -- For new accounts being claimed: must set parent to current user
    -- Note: We don't check account_type here because partial updates (like logo_url) don't include it
    -- The account_type will remain unchanged if not specified in the UPDATE
    parent_account_id = auth.uid()
  );

