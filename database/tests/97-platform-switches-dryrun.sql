DO $test$
DECLARE
  v_out text := '';
  v_n int;
  v_admin uuid;
  v_sender uuid;
  v_conv uuid;
  v_recruiter uuid;
  v_seeker uuid;
  v_pro uuid;
  v_msg text;
  v_key text;
  v_expect text;
  v_table text;
BEGIN
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_recruiter FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT m.sender_id, m.conversation_id INTO v_sender, v_conv FROM public.messages m JOIN public.users u ON u.id = m.sender_id AND u.role <> 'admin' ORDER BY m.created_at DESC LIMIT 1;
  SELECT r.requester_id, r.professional_id INTO v_seeker, v_pro FROM public.referrals r JOIN public.users q ON q.id = r.requester_id AND q.role = 'job_seeker' WHERE r.deleted_at IS NULL ORDER BY r.created_at DESC LIMIT 1;
  IF v_admin IS NULL OR v_recruiter IS NULL OR v_sender IS NULL OR v_seeker IS NULL THEN
    RAISE EXCEPTION 'RESULTS:% missing test subject', E'\nFAIL';
  END IF;

  FOREACH v_table IN ARRAY ARRAY['messages', 'jobs', 'referrals'] LOOP
    v_key := CASE v_table WHEN 'messages' THEN 'messaging_enabled' WHEN 'jobs' THEN 'job_postings_enabled' ELSE 'referral_requests_enabled' END;
    v_expect := CASE v_table WHEN 'messages' THEN 'Messaging is paused' WHEN 'jobs' THEN 'Posting new jobs is paused' ELSE 'New referral requests are paused' END;

    UPDATE public.platform_settings SET value = 'false'::jsonb WHERE key = v_key;
    v_msg := 'no error';
    BEGIN
      IF v_table = 'messages' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_sender, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.messages (conversation_id, sender_id, content) VALUES (v_conv, v_sender, 'dry-run 97');
      ELSIF v_table = 'jobs' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.jobs (recruiter_id, title) VALUES (v_recruiter, 'dry-run 97');
      ELSE
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.referrals (requester_id, professional_id, job_title) VALUES (v_seeker, v_pro, 'dry-run 97 role');
      END IF;
    EXCEPTION WHEN others THEN v_msg := SQLSTATE || ' ' || SQLERRM;
    END;
    RESET ROLE;
    v_out := v_out || E'\n' || CASE WHEN v_msg LIKE 'P0001 ' || v_expect || '%' THEN 'ok   ' ELSE 'FAIL ' END || v_table || ': refused while its switch is off (' || left(v_msg, 60) || ')';

    UPDATE public.platform_settings SET value = 'true'::jsonb WHERE key = v_key;
    v_msg := 'no error';
    BEGIN
      IF v_table = 'messages' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_sender, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.messages (conversation_id, sender_id, content) VALUES (v_conv, v_sender, 'dry-run 97');
      ELSIF v_table = 'jobs' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.jobs (recruiter_id, title) VALUES (v_recruiter, 'dry-run 97');
      ELSE
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.referrals (requester_id, professional_id, job_title) VALUES (v_seeker, v_pro, 'dry-run 97 role two');
      END IF;
    EXCEPTION WHEN others THEN v_msg := SQLSTATE || ' ' || SQLERRM;
    END;
    RESET ROLE;
    v_out := v_out || E'\n' || CASE WHEN v_msg NOT LIKE '%paused%' AND v_msg NOT LIKE '%maintenance%' THEN 'ok   ' ELSE 'FAIL ' END || v_table || ': not refused by the switch while it is on (' || left(v_msg, 70) || ')';

    UPDATE public.platform_settings SET value = 'true'::jsonb WHERE key = 'maintenance_mode';
    v_msg := 'no error';
    BEGIN
      IF v_table = 'messages' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_sender, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.messages (conversation_id, sender_id, content) VALUES (v_conv, v_sender, 'dry-run 97');
      ELSIF v_table = 'jobs' THEN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.jobs (recruiter_id, title) VALUES (v_recruiter, 'dry-run 97');
      ELSE
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        INSERT INTO public.referrals (requester_id, professional_id, job_title) VALUES (v_seeker, v_pro, 'dry-run 97 role three');
      END IF;
    EXCEPTION WHEN others THEN v_msg := SQLSTATE || ' ' || SQLERRM;
    END;
    RESET ROLE;
    v_out := v_out || E'\n' || CASE WHEN v_msg LIKE 'P0001 DirectRefer is under maintenance%' THEN 'ok   ' ELSE 'FAIL ' END || v_table || ': refused during maintenance mode (' || left(v_msg, 60) || ')';
    UPDATE public.platform_settings SET value = 'false'::jsonb WHERE key = 'maintenance_mode';
  END LOOP;

  UPDATE public.platform_settings SET value = 'false'::jsonb WHERE key = 'job_postings_enabled';
  v_msg := 'no error';
  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.jobs (recruiter_id, title) VALUES (v_admin, 'dry-run 97 admin');
  EXCEPTION WHEN others THEN v_msg := SQLSTATE || ' ' || SQLERRM;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_msg NOT LIKE '%paused%' THEN 'ok   ' ELSE 'FAIL ' END || 'admin is not blocked by a switch that is off (' || left(v_msg, 60) || ')';

  v_msg := 'no error';
  BEGIN
    INSERT INTO public.jobs (recruiter_id, title) VALUES (v_recruiter, 'dry-run 97 server');
  EXCEPTION WHEN others THEN v_msg := SQLSTATE || ' ' || SQLERRM;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_msg = 'no error' THEN 'ok   ' ELSE 'FAIL ' END || 'server code is not blocked (' || left(v_msg, 60) || ')';

  DELETE FROM public.platform_settings WHERE key = 'messaging_enabled';
  v_out := v_out || E'\n' || CASE WHEN public.app_setting_on('messaging_enabled', true) THEN 'ok   ' ELSE 'FAIL ' END || 'a switch with no stored value counts as on';

  SELECT count(*) INTO v_n FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename IN ('notifications', 'messages', 'referrals');
  v_out := v_out || E'\n' || CASE WHEN v_n = 3 THEN 'ok   ' ELSE 'FAIL ' END || 'notifications, messages and referrals are in the realtime publication (' || v_n || ' of 3)';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
