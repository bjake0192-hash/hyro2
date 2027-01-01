/*
  Profiles:
  - stop privilege escalation on admin/account/stripe columns
  - restrict row reads to self, staff, and corporate parents
  - expose a public_profiles view with marketplace-safe fields
*/

CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow trusted backend roles. Do not use current_user here: this trigger is SECURITY DEFINER.
  IF public.is_service_role() OR public.is_staff() OR session_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_admin := false;
    NEW.is_master_admin := false;
    NEW.admin_tab_permissions := '[]'::jsonb;
    NEW.is_test_account := COALESCE(NEW.is_test_account, false);
    NEW.stripe_connect_account_id := NULL;
    NEW.stripe_connect_account_status := 'pending';
    NEW.stripe_connect_onboarding_complete := false;
    NEW.stripe_connect_payouts_enabled := false;
    NEW.stripe_connect_charges_enabled := false;
    NEW.subscription_status := COALESCE(NEW.subscription_status, 'none');
    NEW.subscription_id := NULL;
    NEW.is_pro_account := false;
    NEW.welcome_email_sent := false;
    NEW.welcome_email_sent_at := NULL;
    NEW.average_vendor_rating := 0;
    NEW.total_vendor_ratings := 0;
    NEW.average_client_rating := 0;
    NEW.total_client_ratings := 0;

    IF NEW.account_type IS NULL OR NEW.account_type NOT IN ('client', 'vendor', 'child') THEN
      NEW.account_type := 'client';
    END IF;

    IF NEW.account_type = 'child' AND NEW.parent_account_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Child accounts can only be created by their parent';
    END IF;

    IF NEW.account_type <> 'child' THEN
      NEW.parent_account_id := NULL;
      NEW.is_corporate_account := false;
    END IF;

    RETURN NEW;
  END IF;

  -- Non-staff updates cannot change privilege, payout, or identity-control columns.
  NEW.is_admin := OLD.is_admin;
  NEW.is_master_admin := OLD.is_master_admin;
  NEW.admin_tab_permissions := OLD.admin_tab_permissions;
  NEW.is_test_account := OLD.is_test_account;
  NEW.stripe_connect_account_id := OLD.stripe_connect_account_id;
  NEW.stripe_connect_account_status := OLD.stripe_connect_account_status;
  NEW.stripe_connect_onboarding_complete := OLD.stripe_connect_onboarding_complete;
  NEW.stripe_connect_payouts_enabled := OLD.stripe_connect_payouts_enabled;
  NEW.stripe_connect_charges_enabled := OLD.stripe_connect_charges_enabled;
  NEW.subscription_status := OLD.subscription_status;
  NEW.subscription_id := OLD.subscription_id;
  NEW.is_pro_account := OLD.is_pro_account;
  NEW.welcome_email_sent := OLD.welcome_email_sent;
  NEW.welcome_email_sent_at := OLD.welcome_email_sent_at;
  NEW.average_vendor_rating := OLD.average_vendor_rating;
  NEW.total_vendor_ratings := OLD.total_vendor_ratings;
  NEW.average_client_rating := OLD.average_client_rating;
  NEW.total_client_ratings := OLD.total_client_ratings;
  NEW.parent_account_id := OLD.parent_account_id;
  NEW.is_corporate_account := OLD.is_corporate_account;
  NEW.email := OLD.email;

  IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    IF NOT (
      OLD.account_type IN ('client', 'vendor', 'standard')
      AND NEW.account_type IN ('client', 'vendor')
    ) THEN
      RAISE EXCEPTION 'Account type cannot be changed to %', NEW.account_type;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_privileges ON public.profiles;
CREATE TRIGGER protect_profile_privileges
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileges();

REVOKE ALL ON FUNCTION public.protect_profile_privileges() FROM PUBLIC, anon, authenticated;

-- Replace overly broad profile read policies.
DROP POLICY IF EXISTS "Authenticated users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public can view vendor profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Master admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Corporate view child accounts" ON public.profiles;
DROP POLICY IF EXISTS "Staff can view all profiles" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Staff can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY "Corporate view child accounts"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (parent_account_id = auth.uid());

-- Public marketplace fields only. View owner bypasses RLS and returns safe columns.
DROP VIEW IF EXISTS public.public_profiles;
CREATE VIEW public.public_profiles
WITH (security_invoker = false)
AS
SELECT
  id,
  full_name,
  company_name,
  business_name,
  logo_url,
  location,
  city,
  country,
  country_code,
  created_at,
  average_vendor_rating,
  total_vendor_ratings,
  average_client_rating,
  total_client_ratings,
  account_type,
  is_corporate_account,
  is_business,
  business_description,
  business_hours,
  business_address,
  subdomain,
  slug,
  is_vat_registered,
  is_test_account
FROM public.profiles;

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles TO anon, authenticated, service_role;

-- Booking participants can fetch contact details for the other party.
CREATE OR REPLACE FUNCTION public.get_booking_party_profiles(p_booking_ids uuid[])
RETURNS TABLE (
  booking_id uuid,
  party text,
  id uuid,
  full_name text,
  email text,
  phone text,
  business_name text,
  company_name text,
  logo_url text,
  account_type account_type,
  is_business boolean,
  average_vendor_rating numeric,
  total_vendor_ratings integer,
  average_client_rating numeric,
  total_client_ratings integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL AND NOT public.is_service_role() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    b.id,
    'renter'::text,
    p.id,
    p.full_name,
    p.email,
    p.phone,
    p.business_name,
    p.company_name,
    p.logo_url,
    p.account_type,
    p.is_business,
    p.average_vendor_rating,
    p.total_vendor_ratings,
    p.average_client_rating,
    p.total_client_ratings
  FROM bookings b
  JOIN profiles p ON p.id = b.renter_id
  WHERE b.id = ANY(p_booking_ids)
    AND (
      public.is_service_role()
      OR public.is_staff()
      OR b.renter_id = auth.uid()
      OR b.owner_id = auth.uid()
      OR b.assigned_to = auth.uid()
    )
  UNION ALL
  SELECT
    b.id,
    'owner'::text,
    p.id,
    p.full_name,
    p.email,
    p.phone,
    p.business_name,
    p.company_name,
    p.logo_url,
    p.account_type,
    p.is_business,
    p.average_vendor_rating,
    p.total_vendor_ratings,
    p.average_client_rating,
    p.total_client_ratings
  FROM bookings b
  JOIN profiles p ON p.id = b.owner_id
  WHERE b.id = ANY(p_booking_ids)
    AND (
      public.is_service_role()
      OR public.is_staff()
      OR b.renter_id = auth.uid()
      OR b.owner_id = auth.uid()
      OR b.assigned_to = auth.uid()
    )
  UNION ALL
  SELECT
    b.id,
    'assigned'::text,
    p.id,
    p.full_name,
    p.email,
    p.phone,
    p.business_name,
    p.company_name,
    p.logo_url,
    p.account_type,
    p.is_business,
    p.average_vendor_rating,
    p.total_vendor_ratings,
    p.average_client_rating,
    p.total_client_ratings
  FROM bookings b
  JOIN profiles p ON p.id = b.assigned_to
  WHERE b.id = ANY(p_booking_ids)
    AND b.assigned_to IS NOT NULL
    AND (
      public.is_service_role()
      OR public.is_staff()
      OR b.renter_id = auth.uid()
      OR b.owner_id = auth.uid()
      OR b.assigned_to = auth.uid()
      OR p.parent_account_id = auth.uid()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_booking_party_profiles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booking_party_profiles(uuid[]) TO authenticated, service_role;
