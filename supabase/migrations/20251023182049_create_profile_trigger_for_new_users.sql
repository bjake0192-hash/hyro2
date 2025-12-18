/*
  # Create Profile Automatically on User Signup

  1. Changes
    - Create a function that automatically creates a profile when a new user signs up
    - Create a trigger that calls this function after a new user is inserted into auth.users
    - This bypasses RLS by using SECURITY DEFINER

  2. Security
    - Function runs with elevated privileges to bypass RLS
    - Only creates profile for the new user, no data leakage
    - Trigger ensures profile is always created
*/

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, country_code, country)
  VALUES (NEW.id, NEW.email, '', 'GB', 'GB')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Create trigger to automatically create profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
