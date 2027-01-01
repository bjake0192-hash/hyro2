-- Match production migration public_profiles_select_only.
-- REVOKE ALL FROM PUBLIC does not remove Supabase's default per-role grants
-- to anon and authenticated, so write privileges must be revoked explicitly.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.public_profiles FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.public_profiles FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM anon;

-- Same default-grant gap: is_service_role() was revoked from PUBLIC only.
REVOKE EXECUTE ON FUNCTION public.is_service_role() FROM anon;
