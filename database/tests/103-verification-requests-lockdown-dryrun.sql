-- Dry-run for migration 103. Applies it, checks it, undoes it, then raises so
-- the whole transaction is rolled back. Nothing is kept.
DO $test$
DECLARE
  v_out text := '';
  v_u uuid;
  v_other uuid;
  v_err text;
  v_res json;
  v_n int;
  v_flag boolean;
  v_code text;
BEGIN
  SELECT u.id INTO v_u FROM public.users u WHERE u.role::text = 'professional' AND u.deleted_at IS NULL AND u.work_email_verified IS NOT TRUE ORDER BY u.created_at DESC LIMIT 1;
  SELECT u.id INTO v_other FROM public.users u WHERE u.id <> v_u AND u.role::text <> 'admin' AND u.deleted_at IS NULL ORDER BY u.created_at LIMIT 1;

  EXECUTE $mig$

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

$mig$;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u, 'role', 'authenticated')::text, true); PERFORM set_config('request.jwt.claim.sub', v_u::text, true); EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    INSERT INTO public.verification_requests (user_id, request_type, work_email, status, otp_hash, otp_expires_at)
    VALUES (v_u, 'email_otp', 'ceo@big-company-dryrun.com', 'pending', encode(extensions.digest(v_u::text || ':123456', 'sha256'), 'hex'), now() + interval '10 minutes');
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a user can no longer insert a code row with a code they chose (' || v_err || ')';
  BEGIN
    INSERT INTO public.verification_requests (user_id, request_type, status) VALUES (v_u, 'email_otp', 'pending');
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a plain code row is refused too (' || v_err || ')';
  v_res := public.verify_work_email_otp(v_u, '123456');
  v_out := v_out || E'\n' || CASE WHEN NOT (v_res->>'success')::boolean THEN 'ok   ' ELSE 'FAIL ' END || 'the self-chosen code does not verify anything';
  BEGIN
    INSERT INTO public.verification_requests (user_id, request_type, id_card_url, status) VALUES (v_u, 'id_card', 'stored:id-cards/x/y.png', 'approved');
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ' ' || SQLERRM;
  END;
  SELECT count(*) INTO v_n FROM public.verification_requests WHERE user_id = v_u AND request_type = 'id_card' AND status = 'pending';
  v_out := v_out || E'\n' || CASE WHEN v_err = 'no error' AND v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'an ID card request still works and is forced to pending (' || v_err || ')';
  BEGIN
    INSERT INTO public.verification_requests (user_id, request_type, id_card_url, status) VALUES (v_other, 'id_card', 'x', 'pending');
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a user cannot create a request for someone else (' || v_err || ')';
  BEGIN
    EXECUTE 'SELECT count(otp_hash) FROM public.verification_requests' INTO v_n;
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a user cannot read the stored code hash (' || v_err || ')';
  BEGIN
    UPDATE public.verification_requests SET status = 'approved' WHERE user_id = v_u;
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a user cannot update a request (' || v_err || ')';
  SELECT count(*) INTO v_n FROM (SELECT id, user_id, request_type, work_email, id_card_url, status, created_at, reviewed_at FROM public.verification_requests WHERE user_id = v_u AND status = 'pending') t;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the app can still read the columns it uses';
  EXECUTE 'RESET ROLE';

  v_res := public.send_work_email_otp(v_u, 'someone@dryrun-company-103.com');
  v_code := v_res->>'code';
  v_out := v_out || E'\n' || CASE WHEN (v_res->>'success')::boolean THEN 'ok   ' ELSE 'FAIL ' END || 'the server can still create a real code';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u, 'role', 'authenticated')::text, true); PERFORM set_config('request.jwt.claim.sub', v_u::text, true); EXECUTE 'SET LOCAL ROLE authenticated';
  v_res := public.verify_work_email_otp(v_u, v_code);
  EXECUTE 'RESET ROLE';
  SELECT work_email_verified INTO v_flag FROM public.users WHERE id = v_u;
  v_out := v_out || E'\n' || CASE WHEN (v_res->>'success')::boolean AND v_flag THEN 'ok   ' ELSE 'FAIL ' END || 'a real code sent by the server still verifies';

  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN
    EXECUTE 'SELECT count(*) FROM public.verification_requests' INTO v_n;
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a signed-out visitor has no access at all (' || v_err || ')';

  EXECUTE $rb$

DROP TRIGGER IF EXISTS trg_0_verification_requests_guard ON public.verification_requests;
DROP FUNCTION IF EXISTS public.guard_verification_requests();
REVOKE ALL ON public.verification_requests FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.verification_requests TO authenticated;
GRANT SELECT ON public.verification_requests TO anon;

$rb$;
  SELECT count(*) INTO v_n FROM pg_trigger WHERE tgrelid = 'public.verification_requests'::regclass AND tgname = 'trg_0_verification_requests_guard';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 AND has_table_privilege('authenticated', 'public.verification_requests', 'UPDATE') THEN 'ok   ' ELSE 'FAIL ' END || 'the rollback restores the old state';

  RAISE EXCEPTION 'DRYRUN RESULT (everything undone):%', v_out;
END
$test$;
