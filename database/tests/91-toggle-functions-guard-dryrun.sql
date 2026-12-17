DO $test$
DECLARE
  v_out text := '';
  v_seeker uuid; v_pro uuid; v_other_pro uuid; v_admin uuid;
  v_ok boolean; v_val boolean;
BEGIN
  SELECT id INTO v_seeker FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT p.user_id INTO v_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id AND u.role = 'professional' ORDER BY p.user_id LIMIT 1;
  SELECT p.user_id INTO v_other_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id AND u.role = 'professional' WHERE p.user_id <> v_pro ORDER BY p.user_id LIMIT 1;
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' ORDER BY created_at LIMIT 1;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.upsert_professional_toggle(v_pro, 'show_on_find', false); RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a job seeker cannot flip a professional''s switch' ELSE 'FAIL job seeker flipped a professional''s switch' END;

  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.admin_toggle_show_on_find(v_pro, false); RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a job seeker cannot use the admin search switch' ELSE 'FAIL job seeker used the admin switch' END;

  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.upsert_jobseeker_toggle(v_seeker, 'is_open_to_work', true); RESET ROLE; v_ok := true;
  EXCEPTION WHEN others THEN v_out := v_out || E'\n  (' || SQLERRM || ')'; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a job seeker can flip their own Open to work' ELSE 'FAIL job seeker could not flip their own switch' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.upsert_professional_toggle(v_pro, 'open_for_referrals', true); RESET ROLE; v_ok := true;
  EXCEPTION WHEN others THEN v_out := v_out || E'\n  (' || SQLERRM || ')'; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a professional can flip their own switch' ELSE 'FAIL professional could not flip their own switch' END;

  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.upsert_professional_toggle(v_other_pro, 'open_for_referrals', false); RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   a professional cannot flip another professional''s switch' ELSE 'FAIL professional flipped another''s switch' END;

  v_ok := false;
  BEGIN SET LOCAL ROLE authenticated; PERFORM public.upsert_professional_toggle(v_pro, 'professional_verified', true); RESET ROLE;
  EXCEPTION WHEN invalid_parameter_value OR undefined_column THEN v_ok := true; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   columns outside the switch list are refused' ELSE 'FAIL other column accepted' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM public.upsert_professional_toggle(v_other_pro, 'is_open_to_work', true);
    PERFORM public.admin_toggle_show_on_find(v_other_pro, false);
    RESET ROLE;
    SELECT show_on_find INTO v_val FROM public.profiles_professional WHERE user_id = v_other_pro;
    v_ok := v_val IS FALSE;
  EXCEPTION WHEN others THEN v_out := v_out || E'\n  (' || SQLERRM || ')'; END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   an admin can still flip anyone''s switches' ELSE 'FAIL admin could not flip switches' END;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
