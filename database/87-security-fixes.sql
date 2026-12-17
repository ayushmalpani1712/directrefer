-- Migration 87: security fixes from the 2026-12-18 audit. APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18-before-87).
-- Run only after owner approval, after a backup, and after the app change that
-- adds /api/work-email-otp is deployed (that endpoint calls send_work_email_otp
-- with the service role and emails the code).

BEGIN;

-- 1. Nobody can pick "admin" (or any unknown role) when signing up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role text := new.raw_user_meta_data ->> 'role';
BEGIN
  INSERT INTO public.users (id, full_name, email, role, avatar_url)
  VALUES (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.email,
    CASE WHEN v_role IN ('job_seeker', 'professional', 'recruiter')
         THEN v_role::user_role ELSE 'job_seeker'::user_role END,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', null)
  );
  return new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_users_insert_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.app_is_privileged()
     AND NEW.role::text NOT IN ('job_seeker', 'professional', 'recruiter') THEN
    NEW.role := 'job_seeker'::user_role;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_0_users_role_insert ON public.users;
CREATE TRIGGER trg_0_users_role_insert BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_users_insert_role();

-- 2. Work-email verification: the code is emailed, never returned to the browser,
--    is stored hashed, expires in 10 minutes, allows 5 wrong tries, 5 sends a day,
--    and a user can only verify their own account.
ALTER TABLE public.verification_requests
  ADD COLUMN IF NOT EXISTS otp_hash text,
  ADD COLUMN IF NOT EXISTS otp_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS otp_attempts integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.send_work_email_otp(p_user_id uuid, p_email text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(trim(p_email));
  v_domain text := split_part(lower(trim(p_email)), '@', 2);
  v_code text;
BEGIN
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' THEN
    RETURN json_build_object('success', false, 'message', 'Enter a valid work email.');
  END IF;
  IF v_domain IN ('gmail.com','googlemail.com','yahoo.com','yahoo.co.in','outlook.com','hotmail.com',
                  'live.com','icloud.com','me.com','proton.me','protonmail.com','aol.com','rediffmail.com','zoho.com')
     OR EXISTS (SELECT 1 FROM public.blocked_email_domains b WHERE b.domain = v_domain) THEN
    RETURN json_build_object('success', false, 'message', 'Use your company email, not a personal one.');
  END IF;
  IF (SELECT count(*) FROM public.verification_requests
      WHERE user_id = p_user_id AND request_type = 'email_otp'
        AND created_at > now() - interval '1 day') >= 5 THEN
    RETURN json_build_object('success', false, 'message', 'Too many codes today. Try again tomorrow.');
  END IF;

  UPDATE public.verification_requests SET status = 'rejected'
  WHERE user_id = p_user_id AND request_type = 'email_otp' AND status = 'pending';

  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');

  INSERT INTO public.verification_requests (user_id, request_type, work_email, status, otp_hash, otp_expires_at)
  VALUES (p_user_id, 'email_otp', v_email, 'pending',
          encode(extensions.digest(p_user_id::text || ':' || v_code, 'sha256'), 'hex'),
          now() + interval '10 minutes');

  RETURN json_build_object('success', true, 'code', v_code, 'email', v_email);
END;
$function$;

REVOKE ALL ON FUNCTION public.send_work_email_otp(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_work_email_otp(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.verify_work_email_otp(p_user_id uuid, p_code text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_request record;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RETURN json_build_object('success', false, 'message', 'You can only verify your own account.');
  END IF;

  SELECT * INTO v_request
  FROM public.verification_requests
  WHERE user_id = p_user_id AND request_type = 'email_otp' AND status = 'pending'
    AND otp_expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_request IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'No active code. Request a new one.');
  END IF;

  IF v_request.otp_hash IS NULL OR v_request.otp_hash <> encode(extensions.digest(p_user_id::text || ':' || trim(coalesce(p_code, '')), 'sha256'), 'hex') THEN
    UPDATE public.verification_requests
    SET otp_attempts = otp_attempts + 1,
        status = CASE WHEN otp_attempts + 1 >= 5 THEN 'rejected' ELSE status END
    WHERE id = v_request.id;
    RETURN json_build_object('success', false, 'message',
      CASE WHEN v_request.otp_attempts + 1 >= 5 THEN 'Too many wrong codes. Request a new one.'
           ELSE 'That code is not right. Try again.' END);
  END IF;

  UPDATE public.verification_requests
  SET status = 'approved', reviewed_at = now()
  WHERE id = v_request.id;

  UPDATE public.users
  SET work_email = v_request.work_email,
      work_email_verified = true,
      work_verification_method = 'email_otp',
      professional_verified = CASE WHEN role = 'professional' THEN true ELSE professional_verified END,
      recruiter_verified = CASE WHEN role = 'recruiter' THEN true ELSE recruiter_verified END,
      verified = true
  WHERE id = p_user_id;

  RETURN json_build_object('success', true, 'message', 'Work email verified.');
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_work_email_otp(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_work_email_otp(uuid, text) TO authenticated, service_role;

-- 3. Referral/application history: only the people involved (and admins) can read it.
DROP POLICY IF EXISTS state_history_select_scoped ON public.state_history;
CREATE POLICY state_history_select_scoped ON public.state_history
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR changed_by = (SELECT auth.uid())
    OR (entity_type = 'referral' AND EXISTS (
          SELECT 1 FROM public.referrals r
          WHERE r.id = state_history.entity_id
            AND (SELECT auth.uid()) IN (r.requester_id, r.professional_id)))
    OR (entity_type = 'application' AND EXISTS (
          SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id
          WHERE a.id = state_history.entity_id
            AND (SELECT auth.uid()) IN (a.candidate_id, j.recruiter_id)))
  );

-- 4. ID-card uploads: images or PDF only, 10 MB max (matches the app's limit).
UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','application/pdf']
WHERE id = 'id-cards';

-- 5. Durable rate limit for password-reset emails (used by /api/forgot-password).
CREATE TABLE IF NOT EXISTS public.api_rate_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bucket text NOT NULL,
  key_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS api_rate_events_lookup ON public.api_rate_events (bucket, key_hash, created_at DESC);
ALTER TABLE public.api_rate_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_events FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.api_rate_events TO service_role;

COMMIT;
