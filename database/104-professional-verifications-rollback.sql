-- Rollback for migration 104. Roll the app back first. Removes the verification
-- records table (and every record in it), the new columns and functions, and
-- restores the two work-email functions as they were after migration 102/103.
-- Anyone verified under 104 keeps users.work_email_verified but loses the dates.
BEGIN;

SELECT cron.unschedule('directrefer-daily-verification') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'directrefer-daily-verification');

DROP TRIGGER IF EXISTS trg_9_company_change_verification ON public.profiles_professional;
DROP FUNCTION IF EXISTS public.app_trg_company_change_verification();
DROP FUNCTION IF EXISTS public.run_verification_maintenance();
DROP FUNCTION IF EXISTS public.admin_review_verification(uuid, text, text);
DROP FUNCTION IF EXISTS public.request_profile_review(text);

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

  v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');

  INSERT INTO public.verification_requests (user_id, request_type, work_email, status, otp_hash, otp_expires_at)
  VALUES (p_user_id, 'email_otp', v_email, 'pending',
          encode(extensions.digest(p_user_id::text || ':' || v_code, 'sha256'), 'hex'),
          now() + interval '10 minutes');

  RETURN json_build_object('success', true, 'code', v_code, 'email', v_email);
END;
$function$;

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

CREATE OR REPLACE FUNCTION public.guard_users_protected()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false;
    NEW.professional_verified := false;
    NEW.recruiter_verified := false;
    NEW.work_email_verified := false;
    NEW.work_verification_method := NULL;
    NEW.referral_priority := false;
    NEW.successful_invites := 0;
    NEW.status := 'active';
    NEW.is_demo := false;
    NEW.referred_by := NULL;
    NEW.invite_code_used := NULL;
    NEW.email_verified := public.app_my_email_confirmed();
    RETURN NEW;
  END IF;
  IF NEW.email_verified IS DISTINCT FROM OLD.email_verified
     AND NOT (NEW.email_verified IS TRUE AND public.app_my_email_confirmed()) THEN
    RAISE EXCEPTION 'Email verification is set by sign-in, not by the profile' USING ERRCODE = '42501';
  END IF;
  IF (NEW.verified, NEW.professional_verified, NEW.recruiter_verified, NEW.work_email_verified,
      NEW.work_verification_method, NEW.referral_priority, NEW.successful_invites, NEW.is_demo,
      NEW.referred_by, NEW.invite_code_used)
     IS DISTINCT FROM
     (OLD.verified, OLD.professional_verified, OLD.recruiter_verified, OLD.work_email_verified,
      OLD.work_verification_method, OLD.referral_priority, OLD.successful_invites, OLD.is_demo,
      OLD.referred_by, OLD.invite_code_used) THEN
    RAISE EXCEPTION 'Verification and trust fields can only be changed by DirectRefer' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND (OLD.status = 'suspended' OR NEW.status = 'suspended') THEN
    RAISE EXCEPTION 'Account suspension can only be changed by an admin' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP FUNCTION IF EXISTS public.app_apply_verification(uuid);
DROP FUNCTION IF EXISTS public.app_log_verification(uuid, text, text, text, jsonb);
DROP FUNCTION IF EXISTS public.app_company_matches_domain(text, text);
DROP TABLE IF EXISTS public.professional_verifications;
ALTER TABLE public.verification_requests DROP COLUMN IF EXISTS email_domain, DROP COLUMN IF EXISTS email_hash;
ALTER TABLE public.users DROP COLUMN IF EXISTS work_verified_at, DROP COLUMN IF EXISTS work_verification_expires_at, DROP COLUMN IF EXISTS profile_reviewed_at;

COMMIT;
