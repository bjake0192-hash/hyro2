/*
  # Allow Master Admin to Link Child to Any Parent

  1. Changes
    - Update the corporate child account policy to exclude master admins
    - Master admins can link any child to any parent through their own policy
    - Corporate accounts can still only link children to themselves

  2. Security
    - Master admins have full control (existing policy)
    - Corporate accounts restricted to their own children
*/

-- Drop the existing corporate policy
DROP POLICY IF EXISTS "Corporate update child accounts" ON profiles;

-- Recreate with master admin exception
CREATE POLICY "Corporate update child accounts"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    -- Don't apply this policy to master admins (they have their own policy)
    get_my_account_type() != 'master' AND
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
    -- Must set parent to the current user and type to child
    parent_account_id = auth.uid() AND
    account_type = 'child'
  );
