DO $test$
DECLARE
  v_out text := '';
  v_skills int;
  v_scores int;
  v_shown_scores int;
  v_n int;
  v_user uuid;
  v_hidden uuid;
  v_shown uuid;
  v_ok boolean;
BEGIN
  SELECT count(*) INTO v_skills FROM public.profile_skills;
  SELECT count(*) INTO v_scores FROM public.trust_scores;
  SELECT id INTO v_user FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT t.user_id INTO v_shown FROM public.trust_scores t JOIN public.profiles_professional p ON p.user_id = t.user_id WHERE p.show_on_find IS NOT FALSE ORDER BY t.user_id LIMIT 1;
  SELECT t.user_id INTO v_hidden FROM public.trust_scores t JOIN public.profiles_professional p ON p.user_id = t.user_id WHERE p.show_on_find IS FALSE ORDER BY t.user_id LIMIT 1;
  IF v_hidden IS NULL THEN
    SELECT t.user_id INTO v_hidden FROM public.trust_scores t JOIN public.profiles_professional p ON p.user_id = t.user_id WHERE t.user_id <> v_shown ORDER BY t.user_id LIMIT 1;
    UPDATE public.profiles_professional SET show_on_find = false WHERE user_id = v_hidden;
  END IF;
  SELECT count(*) INTO v_shown_scores FROM public.trust_scores t WHERE EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = t.user_id AND p.show_on_find IS NOT FALSE);

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_n FROM public.profile_skills;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor reads ' || v_n || ' of ' || v_skills || ' skill rows';
  SELECT count(*) INTO v_n FROM public.trust_scores;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_shown_scores THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor reads ' || v_n || ' trust scores, expected the ' || v_shown_scores || ' of shown professionals out of ' || v_scores;
  SELECT count(*) INTO v_n FROM public.trust_scores WHERE user_id = v_shown;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor can still read a shown professional''s score';
  SELECT count(*) INTO v_n FROM public.trust_scores WHERE user_id = v_hidden;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor cannot read a hidden professional''s score';
  v_ok := false;
  BEGIN
    UPDATE public.trust_scores SET score = 100 WHERE user_id = v_shown;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor cannot change a trust score';
  v_ok := false;
  BEGIN
    DELETE FROM public.profile_skills;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_ok := v_n = 0;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor cannot delete skills';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.profile_skills;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_skills THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in user still reads all ' || v_skills || ' skill rows (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM public.trust_scores;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_scores THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in user still reads all ' || v_scores || ' trust scores (got ' || v_n || ')';
  RESET ROLE;

  SELECT count(*) INTO v_n FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('trust_scores', 'profile_skills');
  v_out := v_out || E'\n' || CASE WHEN v_n = 7 THEN 'ok   ' ELSE 'FAIL ' END || 'policy count is 7 (the 6 from before plus the new one), got ' || v_n;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
