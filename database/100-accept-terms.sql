-- Migration 100: accept_terms().
-- Records that the signed-in person agreed to the Terms and Privacy Policy, using
-- the server's clock. It only fills an empty value, so a first acceptance is never
-- overwritten. It runs with the caller's own rights (no elevated access).

BEGIN;

CREATE FUNCTION public.accept_terms()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_at timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to continue' USING ERRCODE = '42501';
  END IF;
  UPDATE public.users
     SET terms_accepted_at = coalesce(terms_accepted_at, now()),
         privacy_accepted_at = coalesce(privacy_accepted_at, now())
   WHERE id = v_uid
  RETURNING terms_accepted_at INTO v_at;
  RETURN v_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_terms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_terms() TO authenticated, service_role;

COMMIT;
