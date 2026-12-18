DO $test$
DECLARE
  v_out text := '';
  v_n int;
  v_exp int;
  v_all int;
  v_shown int;
  v_admin uuid;
  v_lonely uuid;
  v_off uuid;
  v_on uuid;
  v_rq uuid;
  v_pr uuid;
  v_recruiter uuid;
  v_hidden uuid;
  v_slug text;
  v_new uuid := gen_random_uuid();
  v_name text;
  v_pro_shown uuid;
BEGIN
  SELECT count(*) INTO v_all FROM public.users;
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_recruiter FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT r.requester_id, r.professional_id INTO v_rq, v_pr FROM public.referrals r
    JOIN public.users u ON u.id = r.professional_id AND u.role = 'professional'
    JOIN public.users q ON q.id = r.requester_id AND q.role = 'job_seeker'
    WHERE r.deleted_at IS NULL ORDER BY r.created_at LIMIT 1;
  SELECT u.id INTO v_lonely FROM public.users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE u.id IN (r.requester_id, r.professional_id))
      AND NOT EXISTS (SELECT 1 FROM public.conversations c WHERE u.id IN (c.user_a_id, c.user_b_id))
      AND NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.candidate_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.screening_attempts s WHERE s.candidate_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.user_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id)
    ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_off FROM public.users u JOIN public.profiles_job_seeker s ON s.user_id = u.id
    WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND NOT s.is_open_to_work AND u.id <> v_lonely AND u.id <> v_rq
      AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE u.id IN (r.requester_id, r.professional_id))
      AND NOT EXISTS (SELECT 1 FROM public.conversations c WHERE u.id IN (c.user_a_id, c.user_b_id))
      AND NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.candidate_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.screening_attempts s2 WHERE s2.candidate_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.user_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id)
    ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_on FROM public.users u JOIN public.profiles_job_seeker s ON s.user_id = u.id
    WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND s.is_open_to_work AND u.id <> v_lonely AND u.id <> v_rq
      AND NOT EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id)
    ORDER BY u.created_at LIMIT 1;

  IF v_admin IS NULL OR v_recruiter IS NULL OR v_rq IS NULL OR v_lonely IS NULL OR v_off IS NULL OR v_on IS NULL THEN
    RAISE EXCEPTION 'RESULTS:% missing test subject: admin % recruiter % request % lonely % off % on %', E'\nFAIL', v_admin IS NOT NULL, v_recruiter IS NOT NULL, v_rq IS NOT NULL, v_lonely IS NOT NULL, v_off IS NOT NULL, v_on IS NOT NULL;
  END IF;

  UPDATE public.profiles_professional SET show_on_find = false WHERE user_id = v_pr;
  UPDATE public.jobs SET stage = 'closed' WHERE stage IN ('active', 'paused');
  SELECT p.user_id INTO v_hidden FROM public.profiles_professional p WHERE p.show_on_find IS FALSE AND p.user_id <> v_pr LIMIT 1;
  SELECT p.user_id INTO v_pro_shown FROM public.profiles_professional p WHERE p.show_on_find IS NOT FALSE LIMIT 1;
  SELECT count(*) INTO v_shown FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id WHERE p.show_on_find IS NOT FALSE;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_n FROM public.public_profiles;
  v_out := v_out || E'\n' || CASE WHEN v_n = (SELECT count(*) FROM public.professional_public_profiles) THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in still sees only shown professionals in public_profiles (got ' || v_n || ')';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_lonely, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users) x;
  SELECT count(*) INTO v_exp FROM (SELECT id FROM public.users WHERE role IN ('job_seeker') AND id <> v_lonely) x;
  v_out := v_out || E'\n' || CASE WHEN v_exp = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker with no links reads no other job seeker account (got ' || v_exp || '); total accounts readable ' || v_n || ' of ' || v_all;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_lonely) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker reads their own account';
  SELECT count(*) INTO v_n FROM (SELECT u.id FROM public.users u JOIN public.professional_directory d ON d.user_id = u.id) x;
  SELECT count(*) INTO v_exp FROM public.professional_directory;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_exp AND v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'every professional in the directory has a readable account (' || v_n || ' of ' || v_exp || ')';
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_pr) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'unrelated job seeker cannot read the account of a professional hidden from search';
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_admin) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'unrelated job seeker cannot read the admin account when the admin has no open job';
  SELECT count(*) INTO v_n FROM public.public_profiles WHERE id IN (v_off, v_on, v_pr, v_admin);
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'public_profiles gives the same answer as the table for a signed-in user (got ' || v_n || ')';
  UPDATE public.users SET city = city WHERE id = v_lonely;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker can still update their own account';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_rq, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_pr) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker reads the account of a hidden professional they sent a request to';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pr, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_rq) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional reads the account of a job seeker who sent them a request';
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_on) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional reads the account of a job seeker with Open to work on';
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_off) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'professional cannot read the account of an unrelated job seeker with Open to work off';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker s WHERE NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = s.user_id)) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'every job seeker profile a professional can read has a readable account (missing ' || v_n || ')';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker s WHERE NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = s.user_id)) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'every job seeker profile a recruiter can read has a readable account (missing ' || v_n || ')';
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_off) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter cannot read the account of an unrelated job seeker with Open to work off';
  RESET ROLE;

  INSERT INTO public.conversations (user_a_id, user_b_id, role_context) VALUES (least(v_lonely, v_off), greatest(v_lonely, v_off), 'job_seeker');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_lonely, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_off) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'two users in a conversation read each other''s account';
  RESET ROLE;

  UPDATE public.jobs SET stage = 'paused' WHERE id = (SELECT id FROM public.jobs WHERE recruiter_id = v_admin AND deleted_at IS NULL LIMIT 1);
  GET DIAGNOSTICS v_exp = ROW_COUNT;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_lonely, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users WHERE id = v_admin) x;
  v_out := v_out || E'\n' || CASE WHEN v_exp = 0 THEN 'skip ' WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker reads the account of whoever posted a job that is active or paused';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT id FROM public.users) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_all THEN 'ok   ' ELSE 'FAIL ' END || 'admin reads all ' || v_all || ' accounts (got ' || v_n || ')';
  RESET ROLE;

  SELECT full_name INTO v_name FROM public.users WHERE id = v_off;
  INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES (v_new, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dryrun-96@example.invalid');
  DELETE FROM public.users WHERE id = v_new;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_new, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.users (id, email, full_name, role) VALUES (v_new, 'dryrun-96@example.invalid', v_name, 'job_seeker');
  RESET ROLE;
  SELECT slug INTO v_slug FROM public.users WHERE id = v_new;
  SELECT count(*) INTO v_n FROM public.users WHERE slug = v_slug;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 AND v_slug IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'a new account with the same name as a hidden one still gets a unique slug';

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_n FROM (SELECT 1 WHERE public.app_can_see_user(v_on) OR public.app_can_see_user(v_pro_shown)) x;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'app_can_see_user answers false for a visitor who is not signed in';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
