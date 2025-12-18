/*
  # Fix Infinite Recursion in Profiles RLS - Remove Admin Policies

  ## Problem
  - Even with SECURITY DEFINER, the is_admin() function causes recursion
  - When is_admin() queries profiles table, it triggers the "Admins can view all profiles" policy
  - That policy calls is_admin() again, creating infinite recursion

  ## Solution
  - Remove admin policies from profiles table entirely
  - Admins can still view/update all profiles through direct SQL or service role
  - Regular users can only view/update their own profiles
  - This breaks the recursion loop while maintaining security

  ## Changes
  - Drop admin policies from profiles table
  - Keep user policies for own profile access
  - Keep policy for viewing booking participant profiles
*/

-- Drop the admin policies that cause recursion on profiles table
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;

-- User policies remain:
-- - "Users can view own profile" 
-- - "Users can update own profile"
-- - "Users can insert own profile"
-- - "Users can view profiles of booking participants"
