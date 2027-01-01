/*
  Harden SECURITY DEFINER functions:
  - revoke default PUBLIC/anon execute
  - add caller checks on privileged operations
  - keep RLS helper functions executable by authenticated
*/

-- Staff helper used by policies and privileged RPCs.
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND (
        is_admin = true
        OR is_master_admin = true
        OR account_type IN ('master', 'admin')
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_service_role()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT coalesce(auth.role(), '') = 'service_role';
$$;

REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_service_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_service_role() TO authenticated, service_role;

-- Account deletion: self, staff, or service role only.
CREATE OR REPLACE FUNCTION public.delete_auth_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff() OR auth.uid() = p_user_id) THEN
    RAISE EXCEPTION 'Not authorized to delete this account';
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user_account_completely(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff() OR auth.uid() = p_user_id) THEN
    RAISE EXCEPTION 'Not authorized to delete this account';
  END IF;

  DELETE FROM availability_blocks WHERE listing_id IN (
    SELECT id FROM listings WHERE owner_id = p_user_id
  );

  DELETE FROM reviews WHERE reviewer_id = p_user_id;
  DELETE FROM bookings WHERE renter_id = p_user_id;
  DELETE FROM bookings WHERE owner_id = p_user_id;
  DELETE FROM listings WHERE owner_id = p_user_id;
  DELETE FROM messages WHERE sender_id = p_user_id OR receiver_id = p_user_id;
  DELETE FROM business_closures WHERE vendor_id = p_user_id;

  PERFORM public.safe_delete_from_table('notifications', 'user_id', p_user_id);
  PERFORM public.safe_delete_from_table('user_activity_logs', 'user_id', p_user_id);
  PERFORM public.safe_delete_from_table('user_files', 'user_id', p_user_id);
  PERFORM public.safe_delete_from_table('payment_transactions', 'user_id', p_user_id);
  PERFORM public.safe_delete_from_table('refunds', 'user_id', p_user_id);
  PERFORM public.safe_delete_from_table('payment_errors', 'user_id', p_user_id);

  BEGIN
    DELETE FROM after_action_reports WHERE vendor_id = p_user_id OR renter_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  BEGIN
    DELETE FROM payouts WHERE vendor_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  DELETE FROM profiles WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_active_users_24h()
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  active_count integer;
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT COUNT(*)::integer INTO active_count
  FROM auth.users
  WHERE last_sign_in_at IS NOT NULL
    AND last_sign_in_at >= (NOW() - INTERVAL '24 hours');

  RETURN COALESCE(active_count, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_active_users_details_24h()
RETURNS TABLE(user_id uuid, email text, last_sign_in_at timestamp with time zone)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    u.id as user_id,
    u.email::text,
    u.last_sign_in_at
  FROM auth.users u
  WHERE u.last_sign_in_at IS NOT NULL
    AND u.last_sign_in_at >= (NOW() - INTERVAL '24 hours')
  ORDER BY u.last_sign_in_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_child_accounts_with_email_status(parent_id uuid)
RETURNS TABLE(id uuid, full_name text, email text, logo_url text, is_admin boolean, email_confirmed_at timestamp with time zone, role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff() OR auth.uid() = parent_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    p.email,
    p.logo_url,
    p.is_admin,
    au.email_confirmed_at,
    NULL::text as role
  FROM profiles p
  LEFT JOIN auth.users au ON p.id = au.id
  WHERE p.parent_account_id = parent_id
  ORDER BY p.full_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_last_login(p_user_id uuid)
RETURNS timestamp with time zone
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  last_login timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT (
    public.is_service_role()
    OR public.is_staff()
    OR auth.uid() = p_user_id
    OR EXISTS (
      SELECT 1 FROM bookings b
      WHERE (b.renter_id = auth.uid() AND b.owner_id = p_user_id)
         OR (b.owner_id = auth.uid() AND b.renter_id = p_user_id)
         OR (b.assigned_to = auth.uid() AND (b.renter_id = p_user_id OR b.owner_id = p_user_id))
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT last_sign_in_at INTO last_login
  FROM auth.users
  WHERE id = p_user_id;

  IF last_login IS NULL THEN
    SELECT created_at INTO last_login
    FROM user_activity_logs
    WHERE user_id = p_user_id
      AND activity_type = 'login'
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  RETURN last_login;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_user_id uuid,
  p_activity_type text,
  p_details jsonb DEFAULT '{}'::jsonb,
  p_ip_address text DEFAULT NULL::text,
  p_user_agent text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff() OR auth.uid() = p_user_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO user_activity_logs (
    user_id,
    activity_type,
    details,
    ip_address,
    user_agent
  ) VALUES (
    COALESCE(auth.uid(), p_user_id),
    p_activity_type,
    p_details,
    p_ip_address,
    p_user_agent
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action_type text,
  p_entity_type text,
  p_entity_id uuid DEFAULT NULL::uuid,
  p_details jsonb DEFAULT '{}'::jsonb,
  p_ip_address text DEFAULT NULL::text,
  p_user_agent text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO audit_logs (
    admin_id,
    action_type,
    entity_type,
    entity_id,
    details,
    ip_address,
    user_agent
  ) VALUES (
    auth.uid(),
    p_action_type,
    p_entity_type,
    p_entity_id,
    p_details,
    p_ip_address,
    p_user_agent
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.has_valid_insurance_for_category(p_user_id uuid, p_category_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_service_role()
    OR public.is_staff()
    OR auth.uid() = p_user_id
    OR EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.owner_id = p_user_id
        AND (b.renter_id = auth.uid() OR b.assigned_to = auth.uid())
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM insurance_certificates
    WHERE user_id = p_user_id
      AND status = 'approved'
      AND expiry_date >= CURRENT_DATE
      AND start_date <= CURRENT_DATE
      AND p_category_id = ANY(category_coverage)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_booking_completion_notifications(
  p_vendor_id uuid,
  p_renter_id uuid,
  p_booking_id uuid,
  p_listing_title text,
  p_has_pdf boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_service_role()
    OR public.is_staff()
    OR EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = p_booking_id
        AND b.owner_id = p_vendor_id
        AND b.renter_id = p_renter_id
        AND (b.owner_id = auth.uid() OR b.renter_id = auth.uid() OR b.assigned_to = auth.uid())
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO notifications (user_id, type, title, message, related_id, is_read)
  VALUES (
    p_vendor_id,
    'booking_update',
    'Booking Completed',
    CASE
      WHEN p_has_pdf THEN
        'Your booking for "' || p_listing_title || '" has been marked as complete. The after-action report has been saved to your files.'
      ELSE
        'Your booking for "' || p_listing_title || '" has been marked as complete.'
    END,
    p_booking_id,
    false
  );

  INSERT INTO notifications (user_id, type, title, message, related_id, is_read)
  VALUES (
    p_renter_id,
    'booking_update',
    'Booking Completed',
    CASE
      WHEN p_has_pdf THEN
        'Your booking for "' || p_listing_title || '" has been completed. The after-action report has been saved to your files.'
      ELSE
        'Your booking for "' || p_listing_title || '" has been completed.'
    END,
    p_booking_id,
    false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_discount_usage(code_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff() OR auth.uid() IS NOT NULL) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE discount_codes
  SET uses_count = uses_count + 1
  WHERE id = code_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_announcement_notifications(
  p_announcement_id uuid,
  p_title text,
  p_message text,
  p_announcement_type text DEFAULT 'info'::text,
  p_target_audience text DEFAULT 'all'::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notification_title text;
BEGIN
  IF NOT (public.is_service_role() OR public.is_staff()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  notification_title := CASE p_announcement_type
    WHEN 'info' THEN '📢 ' || p_title
    WHEN 'warning' THEN '⚠️ ' || p_title
    WHEN 'success' THEN '✅ ' || p_title
    WHEN 'error' THEN '❌ ' || p_title
    ELSE '📢 ' || p_title
  END;

  IF p_target_audience = 'all' THEN
    INSERT INTO notifications (user_id, type, title, message, related_id, is_read, created_at)
    SELECT p.id, 'announcement', notification_title, p_message, p_announcement_id, false, NOW()
    FROM profiles p
    WHERE (p.account_type != 'master' OR p.account_type IS NULL)
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'announcement' AND n.related_id = p_announcement_id
      );
  ELSIF p_target_audience = 'vendors' THEN
    INSERT INTO notifications (user_id, type, title, message, related_id, is_read, created_at)
    SELECT p.id, 'announcement', notification_title, p_message, p_announcement_id, false, NOW()
    FROM profiles p
    WHERE p.account_type = 'vendor'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'announcement' AND n.related_id = p_announcement_id
      );
  ELSIF p_target_audience = 'clients' THEN
    INSERT INTO notifications (user_id, type, title, message, related_id, is_read, created_at)
    SELECT p.id, 'announcement', notification_title, p_message, p_announcement_id, false, NOW()
    FROM profiles p
    WHERE p.account_type = 'client'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'announcement' AND n.related_id = p_announcement_id
      );
  ELSIF p_target_audience = 'corporate' THEN
    INSERT INTO notifications (user_id, type, title, message, related_id, is_read, created_at)
    SELECT p.id, 'announcement', notification_title, p_message, p_announcement_id, false, NOW()
    FROM profiles p
    WHERE p.account_type = 'corporate'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'announcement' AND n.related_id = p_announcement_id
      );
  ELSIF p_target_audience = 'child' THEN
    INSERT INTO notifications (user_id, type, title, message, related_id, is_read, created_at)
    SELECT p.id, 'announcement', notification_title, p_message, p_announcement_id, false, NOW()
    FROM profiles p
    WHERE p.account_type = 'child'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'announcement' AND n.related_id = p_announcement_id
      );
  END IF;
END;
$$;

-- Recreate signup trigger: only client/vendor may come from user metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_full_name text;
  user_country_code text;
  user_account_type text;
  user_business_name text;
  user_business_address text;
  user_business_address_lat numeric;
  user_business_address_lng numeric;
  user_is_vat_registered boolean;
  user_vat_registration_number text;
  user_company_number text;
  resolved_account_type account_type;
BEGIN
  user_full_name := COALESCE(
    NEW.raw_user_meta_data->>'fullName',
    NEW.raw_user_meta_data->>'full_name',
    ''
  );

  user_country_code := COALESCE(NEW.raw_user_meta_data->>'country', 'GB');
  user_account_type := NEW.raw_user_meta_data->>'account_type';
  user_business_name := NEW.raw_user_meta_data->>'business_name';
  user_business_address := NEW.raw_user_meta_data->>'business_address';

  IF NEW.raw_user_meta_data->>'business_address_lat' IS NOT NULL THEN
    user_business_address_lat := (NEW.raw_user_meta_data->>'business_address_lat')::numeric;
  END IF;
  IF NEW.raw_user_meta_data->>'business_address_lng' IS NOT NULL THEN
    user_business_address_lng := (NEW.raw_user_meta_data->>'business_address_lng')::numeric;
  END IF;
  IF NEW.raw_user_meta_data->>'is_vat_registered' IS NOT NULL THEN
    user_is_vat_registered := (NEW.raw_user_meta_data->>'is_vat_registered')::boolean;
  END IF;

  user_vat_registration_number := NEW.raw_user_meta_data->>'vat_registration_number';
  user_company_number := NEW.raw_user_meta_data->>'company_number';

  IF user_account_type IN ('vendor', 'client') THEN
    resolved_account_type := user_account_type::account_type;
  ELSIF user_business_name IS NOT NULL AND user_business_name != '' THEN
    resolved_account_type := 'vendor'::account_type;
  ELSE
    resolved_account_type := 'client'::account_type;
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, country_code, country, account_type,
    business_name, business_address, business_address_lat, business_address_lng,
    is_vat_registered, vat_registration_number, company_number, is_business
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(user_full_name, ''),
    COALESCE(user_country_code, 'GB'),
    COALESCE(user_country_code, 'GB'),
    resolved_account_type,
    NULLIF(user_business_name, ''),
    NULLIF(user_business_address, ''),
    user_business_address_lat,
    user_business_address_lng,
    user_is_vat_registered,
    NULLIF(user_vat_registration_number, ''),
    NULLIF(user_company_number, ''),
    resolved_account_type = 'vendor'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), profiles.full_name),
    business_name = COALESCE(NULLIF(EXCLUDED.business_name, ''), profiles.business_name),
    business_address = COALESCE(NULLIF(EXCLUDED.business_address, ''), profiles.business_address),
    business_address_lat = COALESCE(EXCLUDED.business_address_lat, profiles.business_address_lat),
    business_address_lng = COALESCE(EXCLUDED.business_address_lng, profiles.business_address_lng),
    is_vat_registered = COALESCE(EXCLUDED.is_vat_registered, profiles.is_vat_registered),
    vat_registration_number = COALESCE(NULLIF(EXCLUDED.vat_registration_number, ''), profiles.vat_registration_number),
    company_number = COALESCE(NULLIF(EXCLUDED.company_number, ''), profiles.company_number),
    is_business = COALESCE(EXCLUDED.is_business, profiles.is_business),
    account_type = CASE
      WHEN profiles.account_type IN ('client', 'vendor')
       AND EXCLUDED.account_type IN ('client', 'vendor')
      THEN EXCLUDED.account_type
      ELSE profiles.account_type
    END;

  RETURN NEW;
END;
$$;

-- Maintenance / trigger-only functions: no client execute.
REVOKE ALL ON FUNCTION public.delete_auth_user(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_user_account_completely(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_orphaned_users() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fix_orphaned_users() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_missing_profiles() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recreate_profile_for_user(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.manually_send_welcome_email(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_daily_booking_reminders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_welcome_email_on_confirmation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.test_auth_users_trigger() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_booking_notification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trigger_announcement_notifications() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_client_rating() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_item_rating() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_vendor_rating() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.upsert_user_presence() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_old_typing_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.safe_delete_from_table(text, text, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.delete_auth_user(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_account_completely(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_orphaned_users() TO service_role;
GRANT EXECUTE ON FUNCTION public.fix_orphaned_users() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_missing_profiles() TO service_role;
GRANT EXECUTE ON FUNCTION public.recreate_profile_for_user(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.manually_send_welcome_email(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.send_daily_booking_reminders() TO service_role;
GRANT EXECUTE ON FUNCTION public.safe_delete_from_table(text, text, uuid) TO service_role;

-- Authenticated app RPCs.
REVOKE ALL ON FUNCTION public.get_active_users_24h() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_active_users_details_24h() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_child_accounts_with_email_status(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_last_login(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_user_activity(uuid, text, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_audit_event(text, text, uuid, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_valid_insurance_for_category(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_booking_completion_notifications(uuid, uuid, uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.increment_discount_usage(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_announcement_notifications(uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.insert_insurance_certificate(uuid, text, text, date, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.touch_user_presence() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.validate_discount_code(text, uuid, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_account_type() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_master_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_is_master_admin() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_active_users_24h() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_active_users_details_24h() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_child_accounts_with_email_status(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_last_login(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_user_activity(uuid, text, jsonb, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_audit_event(text, text, uuid, jsonb, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_valid_insurance_for_category(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_booking_completion_notifications(uuid, uuid, uuid, text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_discount_usage(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.send_announcement_notifications(uuid, text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.insert_insurance_certificate(uuid, text, text, date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.touch_user_presence() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_discount_code(text, uuid, numeric) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_account_type() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_master_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_is_master_admin() TO authenticated, service_role;

-- Public stats remain available to signed-out visitors.
REVOKE ALL ON FUNCTION public.get_public_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_stats() TO anon, authenticated, service_role;
