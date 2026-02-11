/*
  # Fix Profile Insert Policy for Signup

  1. Changes
    - Drop existing insert policy that requires authentication
    - Create new insert policy that allows both authenticated and anon users to insert their own profile
    - This allows profile creation during signup process

  2. Security
    - Still restricts users to only insert their own profile (auth.uid() = id)
    - No data access violations
*/

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO public
  WITH CHECK (auth.uid() = id);
