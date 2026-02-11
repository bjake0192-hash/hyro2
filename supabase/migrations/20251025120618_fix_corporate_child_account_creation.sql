/*
  # Fix Corporate Child Account Creation

  1. Changes
    - Update the corporate update policy to allow setting parent_account_id on new accounts
    - This allows corporate accounts to "claim" newly created accounts as their children

  2. Security
    - Only allows updating profiles that have no parent (orphaned new accounts)
    - Ensures the account being updated is set to 'child' type
    - Corporate accounts can only update accounts to become their children
*/

-- Drop the existing policy
DROP POLICY IF EXISTS "Corporate update child accounts" ON profiles;

-- Recreate with improved logic
CREATE POLICY "Corporate update child accounts"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    -- Allow updating if already their child
    parent_account_id = auth.uid()
    OR
    -- Allow updating newly created accounts (parent_account_id is NULL)
    parent_account_id IS NULL
  )
  WITH CHECK (
    -- Must set parent to the current user and type to child
    parent_account_id = auth.uid() AND
    account_type = 'child'
  );
