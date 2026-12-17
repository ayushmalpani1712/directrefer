DO $test$
DECLARE
  v_out text := '';
  v_pro uuid;
  v_s1 uuid;
  v_s2 uuid;
  v_s3 uuid;
  v_ok boolean;
  v_msg text;
BEGIN
  SELECT id INTO v_pro FROM public.users WHERE role = 'professional' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  v_out := '';
  SELECT u.id INTO v_s1 FROM public.users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = u.id AND r.professional_id = v_pro)
    AND NOT EXISTS (SELECT 1 FROM public.conversations c WHERE (c.user_a_id = u.id AND c.user_b_id = v_pro) OR (c.user_b_id = u.id AND c.user_a_id = v_pro))
    ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_s2 FROM public.users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND u.id <> v_s1
    AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = u.id AND r.professional_id = v_pro)
    AND NOT EXISTS (SELECT 1 FROM public.conversations c WHERE (c.user_a_id = u.id AND c.user_b_id = v_pro) OR (c.user_b_id = u.id AND c.user_a_id = v_pro))
    ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_s3 FROM public.users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND u.id NOT IN (v_s1, v_s2)
    AND NOT EXISTS (SELECT 1 FROM public.conversations c WHERE (c.user_a_id = u.id AND c.user_b_id = v_pro) OR (c.user_b_id = u.id AND c.user_a_id = v_pro))
    ORDER BY u.created_at LIMIT 1;
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status) VALUES (v_s3, v_pro, 'Dry run', 'pending');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  v_ok := false; v_msg := '';
  BEGIN
    SET LOCAL ROLE authenticated;
    INSERT INTO public.conversations (user_a_id, user_b_id, role_context) VALUES (LEAST(v_pro, v_s1), GREATEST(v_pro, v_s1), 'PROFESSIONAL');
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := true; v_msg := SQLERRM;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok AND v_msg LIKE 'You can message a job seeker%' THEN 'ok   professional cannot start a chat with a seeker who never asked them' ELSE 'FAIL professional started a chat with an unrelated seeker (' || v_msg || ')' END;

  v_ok := true; v_msg := '';
  BEGIN
    SET LOCAL ROLE authenticated;
    INSERT INTO public.conversations (user_a_id, user_b_id, role_context) VALUES (LEAST(v_pro, v_s3), GREATEST(v_pro, v_s3), 'PROFESSIONAL');
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := false; v_msg := SQLERRM;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   professional can chat with a seeker who asked them' ELSE 'FAIL professional blocked from a seeker who asked them (' || v_msg || ')' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_s2, 'role', 'authenticated')::text, true);
  v_ok := true; v_msg := '';
  BEGIN
    SET LOCAL ROLE authenticated;
    INSERT INTO public.conversations (user_a_id, user_b_id, role_context) VALUES (LEAST(v_pro, v_s2), GREATEST(v_pro, v_s2), 'JOB_SEEKER');
    RESET ROLE;
  EXCEPTION WHEN others THEN v_ok := false; v_msg := SQLERRM;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   seeker can still start a chat with a professional' ELSE 'FAIL seeker blocked from messaging a professional (' || v_msg || ')' END;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
