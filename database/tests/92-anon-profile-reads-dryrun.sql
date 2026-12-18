DO $test$
DECLARE
  v_out text := '';
  v_all int;
  v_visible int;
  v_n int;
  v_seeker uuid;
  v_hidden uuid;
  v_shown uuid;
  v_ok boolean;
BEGIN
  SELECT count(*) INTO v_all FROM public.users WHERE deleted_at IS NULL;
  SELECT count(*) INTO v_visible FROM public.users u WHERE u.deleted_at IS NULL
    AND EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id AND p.show_on_find IS NOT FALSE);
  SELECT id INTO v_seeker FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT user_id INTO v_shown FROM public.profiles_professional WHERE show_on_find IS NOT FALSE ORDER BY user_id LIMIT 1;
  SELECT user_id INTO v_hidden FROM public.profiles_professional WHERE show_on_find IS FALSE ORDER BY user_id LIMIT 1;
  IF v_hidden IS NULL THEN
    SELECT user_id INTO v_hidden FROM public.profiles_professional WHERE user_id <> v_shown ORDER BY user_id LIMIT 1;
    UPDATE public.profiles_professional SET show_on_find = false WHERE user_id = v_hidden;
    v_visible := v_visible - 1;
  END IF;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_n FROM public.public_profiles;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_visible THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor sees ' || v_n || ' profiles, expected the ' || v_visible || ' shown professionals out of ' || v_all || ' users';
  SELECT count(*) INTO v_n FROM public.public_profiles WHERE id = v_seeker;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor cannot read a job seeker by id';
  SELECT count(*) INTO v_n FROM public.public_profiles WHERE id = v_hidden;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor cannot read a hidden professional';
  SELECT count(*) INTO v_n FROM public.public_profiles WHERE id = v_shown;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor can still read a shown professional';
  SELECT count(*) INTO v_n FROM public.professional_public_profiles WHERE user_id = v_hidden;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'hidden professional is not in the professional list (anonymous)';
  SELECT count(*) INTO v_n FROM public.professional_public_profiles WHERE user_id = v_shown;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'shown professional is in the professional list (anonymous)';
  v_ok := false;
  BEGIN
    PERFORM 1 FROM public.users LIMIT 1;
    SELECT count(*) INTO v_n FROM public.users;
    v_ok := v_n = 0;
  EXCEPTION WHEN others THEN v_ok := true;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor still cannot read the users table';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.public_profiles;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_all THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in user still sees all ' || v_all || ' profiles (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM public.professional_public_profiles WHERE user_id = v_hidden;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'hidden professional is not in the professional list (signed in)';
  RESET ROLE;

  SELECT count(*) INTO v_n FROM public.public_profiles;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_all THEN 'ok   ' ELSE 'FAIL ' END || 'server code still sees all profiles';

  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name IN ('public_profiles', 'professional_public_profiles') AND grantee IN ('anon', 'authenticated') AND privilege_type = 'SELECT';
  v_out := v_out || E'\n' || CASE WHEN v_n = 4 THEN 'ok   ' ELSE 'FAIL ' END || 'grants unchanged (' || v_n || ' of 4)';
  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name IN ('public_profiles', 'professional_public_profiles') AND grantee = 'anon' AND privilege_type <> 'SELECT';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'anonymous visitor has no write grant on either view';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
