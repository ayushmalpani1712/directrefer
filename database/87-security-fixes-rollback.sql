-- Rollback for migration 87. Restores the definitions captured from the live database on 2026-12-18.

BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    coalesce((new.raw_user_meta_data ->> 'role')::user_role, 'job_seeker'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', null)
  );
  return new;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.send_work_email_otp(p_user_id uuid, p_email text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_code text;
  v_existing_id uuid;
BEGIN
  SELECT id INTO v_existing_id
  FROM public.verification_requests
  WHERE user_id = p_user_id
    AND work_email = lower(p_email)
    AND type = 'email_otp'
    AND status = 'pending'
    AND otp_expires_at > now()
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN json_build_object('success', true, 'message', 'OTP already sent. Check your email.');
  END IF;

  UPDATE public.verification_requests
  SET status = 'rejected'
  WHERE user_id = p_user_id AND type = 'email_otp' AND status = 'pending';

  v_code := lpad(floor(random() * 1000000)::text, 6, '0');

  INSERT INTO public.verification_requests (user_id, type, work_email, otp_code, otp_expires_at)
  VALUES (p_user_id, 'email_otp', lower(p_email), v_code, now() + interval '10 minutes');

  RETURN json_build_object('success', true, 'otp', v_code, 'message', 'OTP generated. For demo, use the code shown.');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verify_work_email_otp(p_user_id uuid, p_code text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_request record;
BEGIN
  SELECT * INTO v_request
  FROM public.verification_requests
  WHERE user_id = p_user_id
    AND type = 'email_otp'
    AND status = 'pending'
    AND otp_expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_request IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'No pending OTP found. Request a new one.');
  END IF;

  IF v_request.otp_code != p_code THEN
    RETURN json_build_object('success', false, 'message', 'Invalid OTP code. Please try again.');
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

  RETURN json_build_object('success', true, 'message', 'Work email verified! Your professional workspace is now active.');
END;
$function$
;

GRANT EXECUTE ON FUNCTION public.send_work_email_otp(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_work_email_otp(uuid, text) TO anon, authenticated;

DROP TRIGGER IF EXISTS trg_0_users_role_insert ON public.users;
DROP FUNCTION IF EXISTS public.guard_users_insert_role();

ALTER TABLE public.verification_requests
  DROP COLUMN IF EXISTS otp_hash,
  DROP COLUMN IF EXISTS otp_expires_at,
  DROP COLUMN IF EXISTS otp_attempts;

DROP POLICY IF EXISTS state_history_select_scoped ON public.state_history;
CREATE POLICY state_history_select_scoped ON public.state_history AS PERMISSIVE FOR SELECT TO public
  USING ((( SELECT auth.uid() AS uid) IS NOT NULL));

UPDATE storage.buckets SET file_size_limit = NULL, allowed_mime_types = NULL WHERE id = 'id-cards';

DROP TABLE IF EXISTS public.api_rate_events;

COMMIT;
