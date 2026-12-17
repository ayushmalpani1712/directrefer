DO $test$
DECLARE
  v_s uuid; v_p uuid; v_conv uuid; v_out text := ''; v_r jsonb; v_n int; v_mail text; i int;
BEGIN
  SELECT u.id INTO v_s FROM users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL ORDER BY u.created_at LIMIT 1;
  SELECT pp.user_id INTO v_p FROM profiles_professional pp JOIN users u ON u.id = pp.user_id
   WHERE u.role = 'professional' AND u.deleted_at IS NULL AND pp.open_for_referrals
     AND public.referral_slots_used(pp.user_id) < coalesce(pp.referral_capacity, 5) ORDER BY u.created_at LIMIT 1;

  v_r := public.run_daily_referral_maintenance();
  v_out := v_out || E'\ninfo daily job would: ' || v_r::text;
  SELECT count(*) INTO v_n FROM referrals WHERE status = 'pending' AND created_at < now() - interval '14 days';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   no pending request older than 14 days remains' ELSE 'FAIL stale pending remain' END;
  SELECT count(*) INTO v_n FROM profiles_professional pp WHERE pp.referrals_used IS DISTINCT FROM public.referral_slots_used(pp.user_id);
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   slot counters match this month' ELSE 'FAIL slot counters off' END;
  v_r := public.run_daily_referral_maintenance();
  v_out := v_out || E'\n' || CASE WHEN v_r = '{"expired": 0, "reminded": 0, "slots_synced": 0}'::jsonb THEN 'ok   second run changes nothing' ELSE 'FAIL second run: ' || v_r::text END;

  SELECT count(*) INTO v_n FROM cron.job WHERE jobname = 'directrefer-daily-referrals';
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   daily job scheduled' ELSE 'FAIL daily job not scheduled' END;

  v_r := public.hook_before_user_created('{"user":{"email":"someone@mailinator.com"}}'::jsonb);
  v_out := v_out || E'\n' || CASE WHEN v_r ? 'error' THEN 'ok   throwaway email refused' ELSE 'FAIL throwaway email allowed' END;
  v_r := public.hook_before_user_created('{"user":{"email":"x@mail.mailinator.com"}}'::jsonb);
  v_out := v_out || E'\n' || CASE WHEN v_r ? 'error' THEN 'ok   throwaway subdomain refused' ELSE 'FAIL throwaway subdomain allowed' END;
  v_r := public.hook_before_user_created('{"user":{"email":"new.person.84@example.org"}}'::jsonb);
  v_out := v_out || E'\n' || CASE WHEN v_r = '{}'::jsonb THEN 'ok   normal new email allowed' ELSE 'FAIL normal email refused' END;
  SELECT email INTO v_mail FROM auth.users WHERE lower(email) LIKE '%@gmail.com' LIMIT 1;
  IF v_mail IS NOT NULL THEN
    v_r := public.hook_before_user_created(jsonb_build_object('user', jsonb_build_object('email', upper(substr(v_mail, 1, 1)) || '.' || substr(split_part(v_mail, '@', 1), 2) || '+alt@gmail.com')));
    v_out := v_out || E'\n' || CASE WHEN v_r ? 'error' THEN 'ok   gmail dot/plus alias of existing account refused' ELSE 'FAIL gmail alias allowed' END;
    v_r := public.hook_before_user_created(jsonb_build_object('user', jsonb_build_object('email', v_mail)));
    v_out := v_out || E'\n' || CASE WHEN v_r = '{}'::jsonb THEN 'ok   exact existing email left to Supabase' ELSE 'FAIL exact email changed' END;
  END IF;

  FOR i IN 1..10 LOOP
    INSERT INTO referrals (requester_id, professional_id, job_title) VALUES (v_s, v_p, '[E2E_TEST] rate ' || i);
  END LOOP;
  FOR i IN 1..10 LOOP
    INSERT INTO reports (reporter_id, target_id, reason) VALUES (v_s, v_p, 'spam');
  END LOOP;
  INSERT INTO conversations (user_a_id, user_b_id) VALUES (v_s, v_p) RETURNING id INTO v_conv;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_s, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_s::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  BEGIN INSERT INTO referrals (requester_id, professional_id, job_title) VALUES (v_s, v_p, '[E2E_TEST] rate 11'); v_out := v_out || E'\nFAIL 11th request in an hour allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\n' || CASE WHEN SQLERRM LIKE '%too often%' THEN 'ok   11th request in an hour refused' ELSE 'FAIL 11th request refused for other reason: ' || SQLERRM END; END;
  BEGIN INSERT INTO reports (reporter_id, target_id, reason) VALUES (v_s, v_p, 'spam'); v_out := v_out || E'\nFAIL 11th report in a day allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\n' || CASE WHEN SQLERRM LIKE '%too often%' THEN 'ok   11th report in a day refused' ELSE 'note 11th report refused: ' || SQLERRM END; END;
  BEGIN
    FOR i IN 1..30 LOOP INSERT INTO messages (conversation_id, sender_id, content) VALUES (v_conv, v_s, '[E2E_TEST] ' || i); END LOOP;
    v_out := v_out || E'\nok   30 messages in a minute allowed';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL normal messaging blocked: ' || SQLERRM; END;
  BEGIN INSERT INTO messages (conversation_id, sender_id, content) VALUES (v_conv, v_s, '[E2E_TEST] 31'); v_out := v_out || E'\nFAIL 31st message in a minute allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\n' || CASE WHEN SQLERRM LIKE '%too often%' THEN 'ok   31st message in a minute refused' ELSE 'FAIL 31st refused for other reason: ' || SQLERRM END; END;
  BEGIN SELECT count(*) INTO v_n FROM blocked_email_domains; v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   blocked list hidden from users' ELSE 'FAIL users can read blocked list' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   blocked list hidden from users (' || SQLSTATE || ')'; END;
  BEGIN PERFORM public.run_daily_referral_maintenance(); v_out := v_out || E'\nFAIL users can run the daily job'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   users cannot run the daily job (' || SQLSTATE || ')'; END;
  BEGIN PERFORM public.hook_before_user_created('{}'::jsonb); v_out := v_out || E'\nFAIL users can call the signup hook'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   users cannot call the signup hook (' || SQLSTATE || ')'; END;

  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
