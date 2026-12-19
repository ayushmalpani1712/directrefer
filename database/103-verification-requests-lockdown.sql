-- Migration 103: close the work-email verification bypass.
-- Before this, a signed-in user could insert their own verification row with a
-- code they chose and then "verify" it, and could read the stored hash of a real
-- code. Now: users cannot create code rows, cannot set or read code fields, and
-- cannot update or delete rows. Uploading an ID card request still works.
-- No data changes (the table is empty).
BEGIN;

CREATE OR REPLACE FUNCTION public.guard_verification_requests()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'You can only create your own verification request' USING ERRCODE = '42501';
  END IF;
  IF NEW.request_type IS DISTINCT FROM 'id_card' THEN
    RAISE EXCEPTION 'Work email codes are created by DirectRefer, not by the app' USING ERRCODE = '42501';
  END IF;
  NEW.status := 'pending';
  NEW.work_email := NULL;
  NEW.otp_hash := NULL;
  NEW.otp_expires_at := NULL;
  NEW.otp_attempts := 0;
  NEW.reviewed_at := NULL;
  NEW.created_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_0_verification_requests_guard ON public.verification_requests;
CREATE TRIGGER trg_0_verification_requests_guard
  BEFORE INSERT ON public.verification_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_verification_requests();

REVOKE ALL ON public.verification_requests FROM anon;
REVOKE ALL ON public.verification_requests FROM authenticated;
GRANT SELECT (id, user_id, request_type, work_email, id_card_url, status, created_at, reviewed_at)
  ON public.verification_requests TO authenticated;
GRANT INSERT (user_id, request_type, id_card_url, status)
  ON public.verification_requests TO authenticated;

COMMIT;
