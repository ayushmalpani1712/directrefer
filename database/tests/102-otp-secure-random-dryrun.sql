-- Dry-run for migration 102. Replaces the function, checks it, then raises so
-- the whole transaction is undone. Nothing is kept.
DO $test$
DECLARE
  v_out text := '';
  v_user uuid;
  v_acl_before text;
  v_acl_after text;
  v_res json;
  v_n int;
  v_distinct int;
  v_bad int;
  v_hash text;
BEGIN
  SELECT proacl::text INTO v_acl_before FROM pg_proc WHERE oid = 'public.send_work_email_otp(uuid,text)'::regprocedure;
  EXECUTE $q$CREATE OR REPLACE FUNCTION public.send_work_email_otp(p_user_id uuid, p_email text)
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
$function$$q$;
  SELECT proacl::text INTO v_acl_after FROM pg_proc WHERE oid = 'public.send_work_email_otp(uuid,text)'::regprocedure;
  v_out := v_out || E'\n' || CASE WHEN v_acl_before IS NOT DISTINCT FROM v_acl_after THEN 'ok   ' ELSE 'FAIL ' END || 'who may call the function is unchanged';
  v_out := v_out || E'\n' || CASE WHEN pg_get_functiondef('public.send_work_email_otp(uuid,text)'::regprocedure) !~* 'random\(\)' THEN 'ok   ' ELSE 'FAIL ' END || 'the function no longer uses random()';

  SELECT count(*), count(DISTINCT c), count(*) FILTER (WHERE c !~ '^[0-9]{6}$')
    INTO v_n, v_distinct, v_bad
    FROM (SELECT lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0') c FROM generate_series(1, 5000)) t;
  v_out := v_out || E'\n' || CASE WHEN v_bad = 0 THEN 'ok   ' ELSE 'FAIL ' END || '5000 generated codes are all exactly 6 digits';
  v_out := v_out || E'\n' || CASE WHEN v_distinct > 4900 THEN 'ok   ' ELSE 'FAIL ' END || 'the codes are spread out (' || v_distinct || ' different out of 5000)';

  SELECT u.id INTO v_user FROM public.users u
   WHERE u.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM public.verification_requests v WHERE v.user_id = u.id AND v.created_at > now() - interval '1 day')
   ORDER BY u.created_at LIMIT 1;
  v_res := public.send_work_email_otp(v_user, 'someone@dryrun-company-102.com');
  v_out := v_out || E'\n' || CASE WHEN (v_res->>'success')::boolean AND (v_res->>'code') ~ '^[0-9]{6}$' THEN 'ok   ' ELSE 'FAIL ' END || 'a call returns success and a 6-digit code';
  SELECT otp_hash INTO v_hash FROM public.verification_requests WHERE user_id = v_user AND status = 'pending' AND request_type = 'email_otp' ORDER BY created_at DESC LIMIT 1;
  v_out := v_out || E'\n' || CASE WHEN v_hash = encode(extensions.digest(v_user::text || ':' || (v_res->>'code'), 'sha256'), 'hex') THEN 'ok   ' ELSE 'FAIL ' END || 'the stored hash matches the code, so checking the code still works';
  v_res := public.send_work_email_otp(v_user, 'someone@gmail.com');
  v_out := v_out || E'\n' || CASE WHEN NOT (v_res->>'success')::boolean THEN 'ok   ' ELSE 'FAIL ' END || 'a personal email is still refused';

  RAISE EXCEPTION 'DRYRUN RESULT (everything undone):%', v_out;
END
$test$;
