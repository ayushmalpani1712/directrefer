DO $test$
DECLARE
  v_out text := '';
  v_seeker uuid;
  v_pro uuid;
  v_ref uuid;
  v_other uuid;
  v_n int;
  v_t text;
  v_ok boolean;
BEGIN
  SELECT r.id, r.requester_id, r.professional_id INTO v_ref, v_seeker, v_pro
  FROM public.referrals r JOIN public.users u ON u.id = r.requester_id AND u.role = 'job_seeker'
  WHERE r.status = 'pending' ORDER BY r.created_at DESC LIMIT 1;
  IF v_ref IS NULL THEN
    SELECT r.id, r.requester_id, r.professional_id INTO v_ref, v_seeker, v_pro
    FROM public.referrals r JOIN public.users u ON u.id = r.requester_id AND u.role = 'job_seeker'
    ORDER BY r.created_at DESC LIMIT 1;
  END IF;
  SELECT id INTO v_other FROM public.users
  WHERE role = 'job_seeker' AND id <> v_seeker AND deleted_at IS NULL
    AND id NOT IN (SELECT requester_id FROM public.referrals WHERE professional_id = v_pro)
  ORDER BY created_at LIMIT 1;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.users SET role = 'admin' WHERE id = v_seeker;
    SELECT role::text INTO v_t FROM public.users WHERE id = v_seeker;
    v_ok := v_t <> 'admin';
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot make themselves admin' ELSE 'FAIL seeker became admin' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.users SET verified = true, email_verified = true WHERE id = v_seeker AND verified IS NOT TRUE;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot mark themselves verified' ELSE 'FAIL seeker set verified' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM email FROM public.users WHERE id = v_other;
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot read another user''s email' ELSE 'FAIL seeker read another user''s email' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.referrals SET status = 'accepted' WHERE id = v_ref;
    SELECT status::text INTO v_t FROM public.referrals WHERE id = v_ref;
    v_ok := v_t IS DISTINCT FROM 'accepted' OR (SELECT status::text FROM public.referrals WHERE id = v_ref) IS NULL;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot accept their own request' ELSE 'FAIL seeker accepted their own request' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    INSERT INTO public.referrals (requester_id, professional_id, job_title, note) VALUES (v_other, v_pro, 'Dry run', repeat('x', 60));
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot send a request in someone else''s name' ELSE 'FAIL seeker sent a request as another user' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.trust_scores SET score = 100 WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot change a trust score' ELSE 'FAIL seeker changed a trust score' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_professional SET bio = 'dry run' WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot edit a professional''s profile' ELSE 'FAIL seeker edited a professional''s profile' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM * FROM public.admin_users LIMIT 1;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  IF NOT v_ok THEN
    BEGIN
      SET LOCAL ROLE authenticated;
      SELECT count(*) INTO v_n FROM public.admin_users;
      v_ok := v_n = 0;
      RESET ROLE;
    EXCEPTION WHEN others THEN v_ok := true;
    END;
    RESET ROLE;
  END IF;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot list users through the admin view' ELSE 'FAIL seeker can read the admin user list' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_n FROM storage.objects WHERE bucket_id = 'resumes' AND name NOT LIKE v_seeker::text || '/%';
    v_ok := v_n = 0;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot list other people''s resume files' ELSE 'FAIL seeker can list ' || v_n || ' other resume files' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_n FROM storage.objects WHERE bucket_id = 'id-cards';
    v_ok := v_n = (SELECT count(*) FROM storage.objects WHERE bucket_id = 'id-cards' AND name LIKE v_seeker::text || '/%');
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker cannot list other people''s ID cards' ELSE 'FAIL seeker can list other ID cards' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_n FROM public.state_history WHERE changed_by IS DISTINCT FROM v_seeker;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_n := -1;
  END;
  RESET ROLE;
  v_out := v_out || E'\ninfo seeker can see ' || v_n || ' history rows made by others (fixed by migration 87, not yet applied)';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_job_seeker SET bio = 'dry run' WHERE user_id = v_other;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   professional cannot edit a seeker''s profile' ELSE 'FAIL professional edited a seeker''s profile' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_professional SET referrals_used = 0, referral_capacity = 999 WHERE user_id = v_pro;
    SELECT referral_capacity INTO v_n FROM public.profiles_professional WHERE user_id = v_pro;
    v_ok := v_n IS DISTINCT FROM 999;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   professional cannot reset their own referral counts' ELSE 'info professional can set capacity 999 and reset used count (check if intended)' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    INSERT INTO public.conversations (user_a_id, user_b_id) VALUES (v_pro, v_other);
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   professional cannot open a chat with an unrelated seeker' ELSE 'info professional can open a chat with any seeker' END;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
