-- Fix RLS policy for investor_news to allow INSERT operations
-- The previous policy only had USING clause which doesn't cover INSERT
-- We need WITH CHECK clause for INSERT operations

-- Drop the existing policy
DROP POLICY IF EXISTS "Master admins can manage investor news" ON investor_news;

-- Create separate policies for each operation
-- Policy for SELECT
CREATE POLICY "Master admins can select investor news"
  ON investor_news
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Policy for UPDATE
CREATE POLICY "Master admins can update investor news"
  ON investor_news
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Policy for DELETE
CREATE POLICY "Master admins can delete investor news"
  ON investor_news
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Policy for INSERT (using WITH CHECK)
CREATE POLICY "Master admins can insert investor news"
  ON investor_news
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

