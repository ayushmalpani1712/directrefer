DO $test$
DECLARE
  v_out text := '';
  v_admin uuid := gen_random_uuid();
  v_rec uuid := gen_random_uuid();
  v_bad uuid := gen_random_uuid();
  v_pro uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_direct uuid := gen_random_uuid();
  v_role text;
  v_n int;
  v_j json;
  v_code text;
  v_ok boolean;
  i int;
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  VALUES
    (v_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-admin@example.invalid', '{"role":"admin","full_name":"[E2E_TEST] a"}', '{"provider":"email"}', now(), now()),
    (v_rec, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-rec@example.invalid', '{"role":"recruiter","full_name":"[E2E_TEST] r"}', '{"provider":"email"}', now(), now()),
    (v_bad, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-bad@example.invalid', '{"role":"superuser","full_name":"[E2E_TEST] b"}', '{"provider":"email"}', now(), now()),
    (v_pro, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-pro@example.invalid', '{"role":"professional","full_name":"[E2E_TEST] p"}', '{"provider":"email"}', now(), now()),
    (v_other, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-other@example.invalid', '{"full_name":"[E2E_TEST] o"}', '{"provider":"email"}', now(), now()),
    (v_direct, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2e-87-direct@example.invalid', '{"full_name":"[E2E_TEST] d"}', '{"provider":"email"}', now(), now());

  SELECT role::text INTO v_role FROM public.users WHERE id = v_admin;
  v_out := v_out || E'\n' || CASE WHEN v_role = 'job_seeker' THEN 'ok   sign-up asking for admin becomes job_seeker' ELSE 'FAIL sign-up admin became ' || coalesce(v_role, 'null') END;
  SELECT role::text INTO v_role FROM public.users WHERE id = v_rec;
  v_out := v_out || E'\n' || CASE WHEN v_role = 'recruiter' THEN 'ok   sign-up as recruiter still works' ELSE 'FAIL recruiter became ' || coalesce(v_role, 'null') END;
  SELECT role::text INTO v_role FROM public.users WHERE id = v_pro;
  v_out := v_out || E'\n' || CASE WHEN v_role = 'professional' THEN 'ok   sign-up as professional still works' ELSE 'FAIL professional became ' || coalesce(v_role, 'null') END;
  SELECT role::text INTO v_role FROM public.users WHERE id = v_bad;
  v_out := v_out || E'\n' || CASE WHEN v_role = 'job_seeker' THEN 'ok   unknown role falls back to job_seeker without breaking sign-up' ELSE 'FAIL unknown role became ' || coalesce(v_role, 'null') END;

  DELETE FROM public.users WHERE id = v_direct;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_direct, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.users (id, email, full_name, role) VALUES (v_direct, 'e2e-87-direct@example.invalid', '[E2E_TEST] d', 'admin');
  EXCEPTION WHEN others THEN NULL;
  END;
  RESET ROLE;
  SELECT role::text INTO v_role FROM public.users WHERE id = v_direct;
  v_out := v_out || E'\n' || CASE WHEN v_role IS DISTINCT FROM 'admin' THEN 'ok   direct insert as admin is refused or downgraded (' || coalesce(v_role, 'refused') || ')' ELSE 'FAIL direct insert made an admin' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.state_history sh
   WHERE NOT (sh.changed_by = v_other
     OR (sh.entity_type = 'referral' AND EXISTS (SELECT 1 FROM public.referrals r WHERE r.id = sh.entity_id AND v_other IN (r.requester_id, r.professional_id))));
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   a new user sees no one else''s referral history' ELSE 'FAIL new user sees ' || v_n || ' history rows of others' END;
  SELECT count(*) INTO v_n FROM public.state_history;
  v_out := v_out || E'\ninfo history rows that still exist for admins and participants: ' || v_n;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_ok := false;
  BEGIN
    PERFORM public.send_work_email_otp(v_pro, 'p@acme-87-test.com');
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a browser cannot ask for a code directly (server only)' ELSE 'FAIL browser can call send_work_email_otp' END;

  v_j := public.send_work_email_otp(v_pro, 'me@gmail.com');
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean IS FALSE THEN 'ok   personal email refused' ELSE 'FAIL personal email accepted' END;
  v_j := public.send_work_email_otp(v_pro, 'not an email');
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean IS FALSE THEN 'ok   malformed email refused' ELSE 'FAIL malformed email accepted' END;
  v_j := public.send_work_email_otp(v_pro, 'P@Acme-87-Test.com');
  v_code := v_j->>'code';
  v_out := v_out || E'\n' || CASE WHEN v_code ~ '^[0-9]{6}$' AND v_j->>'email' = 'p@acme-87-test.com' THEN 'ok   server gets a 6-digit code to email' ELSE 'FAIL no code for a company email: ' || v_j::text END;
  SELECT count(*) INTO v_n FROM public.verification_requests WHERE user_id = v_pro AND otp_hash IS NOT NULL AND otp_hash <> v_code;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   code stored only as a hash' ELSE 'FAIL code storage wrong' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_j := public.verify_work_email_otp(v_pro, v_code);
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean IS FALSE THEN 'ok   another user cannot verify someone else''s account' ELSE 'FAIL another user verified the account' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  FOR i IN 1..5 LOOP
    v_j := public.verify_work_email_otp(v_pro, '000000');
  END LOOP;
  v_j := public.verify_work_email_otp(v_pro, v_code);
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean IS FALSE THEN 'ok   5 wrong guesses burn the code' ELSE 'FAIL code still works after 5 wrong guesses' END;

  v_j := public.send_work_email_otp(v_pro, 'p@acme-87-test.com');
  v_code := v_j->>'code';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_j := public.verify_work_email_otp(v_pro, v_code);
  RESET ROLE;
  SELECT (work_email_verified AND professional_verified AND work_email = 'p@acme-87-test.com') INTO v_ok FROM public.users WHERE id = v_pro;
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean AND v_ok THEN 'ok   right code verifies the professional' ELSE 'FAIL right code did not verify: ' || v_j::text END;

  FOR i IN 1..4 LOOP
    v_j := public.send_work_email_otp(v_pro, 'p@acme-87-test.com');
  END LOOP;
  v_out := v_out || E'\n' || CASE WHEN (v_j->>'success')::boolean IS FALSE THEN 'ok   at most 5 codes a day' ELSE 'FAIL sixth code in a day was sent' END;

  SELECT count(*) INTO v_n FROM storage.buckets WHERE id = 'id-cards' AND file_size_limit = 10485760 AND 'application/pdf' = ANY (allowed_mime_types) AND NOT ('text/html' = ANY (allowed_mime_types));
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   id-cards accept only images/PDF up to 10 MB' ELSE 'FAIL id-cards bucket limits not set' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_ok := false;
  BEGIN
    PERFORM count(*) FROM public.api_rate_events;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   rate-limit table is server only' ELSE 'FAIL signed-in user can read rate-limit table' END;

  SELECT count(*) INTO v_n FROM public.users WHERE role = 'admin';
  v_out := v_out || E'\ninfo admin accounts: ' || v_n;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
