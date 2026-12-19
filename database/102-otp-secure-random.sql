-- Migration 102: the work-email verification code now comes from the database's
-- cryptographic random source (pgcrypto gen_random_bytes) instead of random(),
-- which is predictable. One line of send_work_email_otp changes. No data changes.
BEGIN;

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

COMMIT;
