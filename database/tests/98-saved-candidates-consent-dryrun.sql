DO $test$
DECLARE
  v_out text := '';
  v_n int;
  v_admin uuid;
  v_recruiter uuid;
  v_other uuid;
  v_cand uuid;
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_ts timestamptz;
  v_ts2 timestamptz;
  v_role text;
  v_msg text;
BEGIN
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_recruiter FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_other FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL AND id <> v_recruiter ORDER BY created_at LIMIT 1;
  SELECT id INTO v_cand FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  IF v_admin IS NULL OR v_recruiter IS NULL OR v_other IS NULL OR v_cand IS NULL THEN
    RAISE EXCEPTION 'RESULTS:% missing test subject', E'\nFAIL';
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.saved_candidates (recruiter_id, candidate_id) VALUES (v_recruiter, v_cand);
  SELECT count(*) INTO v_n FROM public.saved_candidates;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter saves a candidate and reads it back';
  v_msg := 'no error';
  BEGIN INSERT INTO public.saved_candidates (recruiter_id, candidate_id) VALUES (v_other, v_cand); EXCEPTION WHEN others THEN v_msg := SQLSTATE; END;
  v_out := v_out || E'\n' || CASE WHEN v_msg = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter cannot save on behalf of someone else (' || v_msg || ')';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.saved_candidates;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'another user cannot read those saves (got ' || v_n || ')';
  DELETE FROM public.saved_candidates WHERE recruiter_id = v_recruiter;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'another user cannot remove those saves';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cand, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.saved_candidates;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the saved candidate cannot see who saved them';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  v_msg := 'no error';
  BEGIN SELECT count(*) INTO v_n FROM public.saved_candidates; EXCEPTION WHEN insufficient_privilege THEN v_msg := 'denied'; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_msg = 'denied' THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in cannot read saved candidates';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  DELETE FROM public.saved_candidates WHERE recruiter_id = v_recruiter AND candidate_id = v_cand;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter removes their own save';

  INSERT INTO auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
    VALUES (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dryrun-98a@example.invalid', '{"full_name":"Dry Run A","role":"professional","terms_accepted":true}'::jsonb);
  INSERT INTO auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
    VALUES (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dryrun-98b@example.invalid', '{"full_name":"Dry Run B"}'::jsonb);
  SELECT terms_accepted_at, privacy_accepted_at, role::text INTO v_ts, v_ts2, v_role FROM public.users WHERE id = v_a;
  v_out := v_out || E'\n' || CASE WHEN v_ts IS NOT NULL AND v_ts2 IS NOT NULL AND v_role = 'professional' THEN 'ok   ' ELSE 'FAIL ' END || 'signup with the box ticked stores the acceptance time and keeps the chosen role';
  SELECT terms_accepted_at, role::text INTO v_ts, v_role FROM public.users WHERE id = v_b;
  v_out := v_out || E'\n' || CASE WHEN v_ts IS NULL AND v_role = 'job_seeker' THEN 'ok   ' ELSE 'FAIL ' END || 'signup without the flag stores no acceptance';

  UPDATE public.profiles_professional SET show_on_find = true WHERE user_id = v_admin;
  SELECT count(*) INTO v_n FROM public.profiles_professional WHERE user_id = v_admin AND show_on_find IS NOT FALSE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'an admin account cannot be switched to shown in search';
  UPDATE public.profiles_professional SET show_on_find = false WHERE user_id = (SELECT p.user_id FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id AND u.role = 'professional' LIMIT 1);
  UPDATE public.profiles_professional SET show_on_find = true WHERE user_id = (SELECT p.user_id FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id AND u.role = 'professional' WHERE p.show_on_find IS FALSE LIMIT 1);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  SELECT count(*) INTO v_n FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id AND u.role = 'professional' WHERE p.show_on_find IS FALSE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a professional can still switch search visibility off and on';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
