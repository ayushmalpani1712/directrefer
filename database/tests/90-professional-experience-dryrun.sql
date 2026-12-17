DO $test$
DECLARE
  v_out text := '';
  v_pro uuid;
  v_other_pro uuid;
  v_seeker uuid;
  v_n int;
  v_ok boolean;
  v_entry jsonb := '[{"title":"SDE II","org":"Dry Run Labs","period":"2022 - Present","desc":"Payments"}]';
BEGIN
  SELECT user_id INTO v_pro FROM public.profiles_professional ORDER BY user_id LIMIT 1;
  SELECT user_id INTO v_other_pro FROM public.profiles_professional WHERE user_id <> v_pro ORDER BY user_id LIMIT 1;
  SELECT id INTO v_seeker FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;

  SELECT count(*) INTO v_n FROM public.profiles_professional WHERE experience <> '[]'::jsonb;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   every existing professional starts with an empty list' ELSE 'FAIL ' || v_n || ' rows not empty' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_professional SET experience = v_entry WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_n := -1;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 AND (SELECT experience FROM public.profiles_professional WHERE user_id = v_pro) = v_entry THEN 'ok   a professional can save their own experience' ELSE 'FAIL professional could not save experience (' || v_n || ')' END;

  v_ok := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_professional SET experience = (SELECT jsonb_agg(v_entry->0) FROM generate_series(1, 31)) WHERE user_id = v_pro;
    RESET ROLE;
  EXCEPTION WHEN check_violation THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   more than 30 entries is refused' ELSE 'FAIL 31 entries accepted' END;

  BEGIN
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles_professional SET experience = v_entry WHERE user_id = v_other_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_n := 0;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   a professional cannot change someone else''s experience' ELSE 'FAIL changed another professional''s experience' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  BEGIN
    SET LOCAL ROLE authenticated;
    SELECT jsonb_array_length(experience) INTO v_n FROM public.profiles_professional WHERE user_id = v_pro;
    RESET ROLE;
  EXCEPTION WHEN others THEN v_n := -1;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   a signed-in job seeker can read it' ELSE 'FAIL job seeker read ' || coalesce(v_n::text, 'nothing') END;

  BEGIN
    SET LOCAL ROLE anon;
    PERFORM experience FROM public.profiles_professional LIMIT 1;
    v_ok := false;
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN v_ok := true;
  END;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   signed-out visitors cannot read it' ELSE 'FAIL signed-out visitors can read experience' END;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
