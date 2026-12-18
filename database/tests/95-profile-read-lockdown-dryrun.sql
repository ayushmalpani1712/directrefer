DO $test$
DECLARE
  v_out text := '';
  v_n int;
  v_exp int;
  v_txt text;
  v_txt2 text;
  v_seekers int;
  v_on int;
  v_pros int;
  v_shown int;
  v_admin uuid;
  v_seeker uuid;
  v_seeker_on uuid;
  v_seeker_off uuid;
  v_pro uuid;
  v_recruiter uuid;
  v_rq uuid;
  v_pr uuid;
  v_rq_status text;
  v_denied boolean;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE is_open_to_work) INTO v_seekers, v_on FROM public.profiles_job_seeker;
  SELECT count(*), count(*) FILTER (WHERE show_on_find IS NOT FALSE) INTO v_pros, v_shown FROM public.profiles_professional;
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_recruiter FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT r.requester_id, r.professional_id, r.status::text INTO v_rq, v_pr, v_rq_status
    FROM public.referrals r JOIN public.users u ON u.id = r.professional_id AND u.role = 'professional'
    JOIN public.users q ON q.id = r.requester_id AND q.role = 'job_seeker'
    WHERE r.deleted_at IS NULL AND r.status NOT IN ('accepted', 'referral_submitted', 'application_submitted')
      AND NOT EXISTS (SELECT 1 FROM public.referrals x WHERE x.requester_id = r.requester_id AND x.professional_id = r.professional_id AND x.status IN ('accepted', 'referral_submitted', 'application_submitted'))
    ORDER BY r.created_at LIMIT 1;
  SELECT u.id INTO v_seeker FROM public.users u JOIN public.profiles_job_seeker s ON s.user_id = u.id
    WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = u.id)
    ORDER BY u.created_at LIMIT 1;
  SELECT s.user_id INTO v_seeker_on FROM public.profiles_job_seeker s JOIN public.users u ON u.id = s.user_id AND u.role = 'job_seeker'
    WHERE s.is_open_to_work AND s.user_id <> v_seeker AND s.user_id <> v_rq ORDER BY s.user_id LIMIT 1;
  SELECT s.user_id INTO v_seeker_off FROM public.profiles_job_seeker s JOIN public.users u ON u.id = s.user_id AND u.role = 'job_seeker'
    WHERE NOT s.is_open_to_work AND s.user_id <> v_seeker AND s.user_id <> v_rq
      AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = s.user_id)
      AND NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.candidate_id = s.user_id)
    ORDER BY s.user_id LIMIT 1;
  SELECT u.id INTO v_pro FROM public.users u JOIN public.profiles_professional p ON p.user_id = u.id
    WHERE u.role = 'professional' AND u.deleted_at IS NULL AND u.id <> v_pr ORDER BY u.created_at LIMIT 1;

  IF v_admin IS NULL OR v_recruiter IS NULL OR v_rq IS NULL OR v_seeker IS NULL OR v_seeker_on IS NULL OR v_seeker_off IS NULL OR v_pro IS NULL THEN
    RAISE EXCEPTION 'RESULTS:% missing test subject: admin % recruiter % request % seeker % on % off % pro %', E'\nFAIL', v_admin IS NOT NULL, v_recruiter IS NOT NULL, v_rq IS NOT NULL, v_seeker IS NOT NULL, v_seeker_on IS NOT NULL, v_seeker_off IS NOT NULL, v_pro IS NOT NULL;
  END IF;

  UPDATE public.profiles_professional SET hide_company = true, show_on_find = false, company_name = 'SecretCo', experience = '[{"company":"SecretCo"}]'::jsonb WHERE user_id = v_pr;
  UPDATE public.profiles_job_seeker SET is_open_to_work = false, resume_url = 'resumes/test/path.pdf' WHERE user_id = v_rq;
  UPDATE public.profiles_job_seeker SET resume_url = 'resumes/test/on.pdf' WHERE user_id = v_seeker_on;
  SELECT count(*), count(*) FILTER (WHERE is_open_to_work) INTO v_seekers, v_on FROM public.profiles_job_seeker;
  SELECT count(*), count(*) FILTER (WHERE show_on_find IS NOT FALSE) INTO v_pros, v_shown FROM public.profiles_professional;

  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  v_denied := false; BEGIN SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker) x; EXCEPTION WHEN insufficient_privilege THEN v_denied := true; END;
  v_out := v_out || E'\n' || CASE WHEN v_denied THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in cannot read job seeker profiles';
  v_denied := false; BEGIN SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_recruiter) x; EXCEPTION WHEN insufficient_privilege THEN v_denied := true; END;
  v_out := v_out || E'\n' || CASE WHEN v_denied THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in cannot read recruiter profiles';
  v_denied := false; BEGIN SELECT count(*) INTO v_n FROM public.professional_directory; EXCEPTION WHEN insufficient_privilege THEN v_denied := true; END;
  v_out := v_out || E'\n' || CASE WHEN v_denied THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in cannot read professional_directory';
  v_denied := false; BEGIN SELECT count(*) INTO v_n FROM public.seeker_resume_paths(ARRAY[v_rq]); EXCEPTION WHEN insufficient_privilege THEN v_denied := true; END;
  v_out := v_out || E'\n' || CASE WHEN v_denied THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in cannot call seeker_resume_paths';
  SELECT count(*) INTO v_n FROM public.professional_public_profiles;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_shown THEN 'ok   ' ELSE 'FAIL ' END || 'visitor not signed in still reads the ' || v_shown || ' shown professionals through the public view (got ' || v_n || ')';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker reads only their own job seeker profile (got ' || v_n || ' of ' || v_seekers || ')';
  v_denied := false; BEGIN SELECT count(*) INTO v_n FROM (SELECT resume_url FROM public.profiles_job_seeker) x; EXCEPTION WHEN insufficient_privilege THEN v_denied := true; END;
  v_out := v_out || E'\n' || CASE WHEN v_denied THEN 'ok   ' ELSE 'FAIL ' END || 'resume path column is not readable from the table';
  SELECT count(*) INTO v_n FROM public.seeker_resume_paths(ARRAY[v_rq, v_seeker_on]);
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker gets no resume path of other job seekers (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_professional) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker reads 0 rows from the professional table directly (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM public.professional_directory;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_shown THEN 'ok   ' ELSE 'FAIL ' END || 'unrelated job seeker sees the ' || v_shown || ' shown professionals in the directory, not the hidden ones (got ' || v_n || ' of ' || v_pros || ')';
  SELECT count(*) INTO v_n FROM public.professional_directory WHERE user_id = v_pr;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'unrelated job seeker cannot see a professional who is hidden from search';
  UPDATE public.profiles_job_seeker SET headline = headline WHERE user_id = v_seeker;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker can still update their own profile';
  UPDATE public.profiles_job_seeker SET resume_url = 'resumes/test/own.pdf' WHERE user_id = v_seeker;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker can still save their own resume path';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_rq, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*), max(company_name), max(experience::text) INTO v_n, v_txt, v_txt2 FROM public.professional_directory WHERE user_id = v_pr;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker who sent a request still sees that professional after they hide from search';
  v_out := v_out || E'\n' || CASE WHEN v_txt IS NULL AND v_txt2 IS NULL THEN 'ok   ' ELSE 'FAIL ' END || 'hidden company and experience are blank to a requester whose request is not accepted (status ' || v_rq_status || ')';
  SELECT count(*) INTO v_n FROM public.seeker_resume_paths(ARRAY[v_rq]);
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'job seeker gets their own resume path from the function';
  RESET ROLE;

  UPDATE public.referrals SET status = 'accepted' WHERE requester_id = v_rq AND professional_id = v_pr AND deleted_at IS NULL;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_rq, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT max(company_name) INTO v_txt FROM public.professional_directory WHERE user_id = v_pr;
  v_out := v_out || E'\n' || CASE WHEN v_txt = 'SecretCo' THEN 'ok   ' ELSE 'FAIL ' END || 'hidden company is shown to a requester once the request is accepted';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pr, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker WHERE user_id = v_rq) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional reads the profile of a job seeker who sent them a request, even with Open to work off';
  SELECT count(*) INTO v_n FROM public.seeker_resume_paths(ARRAY[v_rq]);
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional gets the resume path of a job seeker who sent them a request';
  SELECT count(*) INTO v_n FROM public.seeker_resume_paths(ARRAY[v_seeker_on]);
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'professional gets no resume path of a job seeker with no request to them, even with Open to work on';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker WHERE user_id = v_seeker_on) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional reads a job seeker profile with Open to work on';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker WHERE user_id = v_seeker_off) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'professional cannot read an unrelated job seeker profile with Open to work off';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_professional) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional reads only their own row from the professional table (got ' || v_n || ')';
  SELECT max(company_name) INTO v_txt FROM public.professional_directory WHERE user_id = v_pr;
  v_out := v_out || E'\n' || CASE WHEN v_txt = 'SecretCo' THEN 'ok   ' ELSE 'FAIL ' END || 'professional sees their own hidden company in the directory';
  UPDATE public.profiles_professional SET bio = bio WHERE user_id = v_pr;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'professional can still update their own profile';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.professional_directory WHERE user_id = v_pr;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'another professional cannot see the hidden professional';
  RESET ROLE;

  SELECT count(*) INTO v_exp FROM public.profiles_job_seeker s WHERE s.is_open_to_work
     OR EXISTS (SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id WHERE a.candidate_id = s.user_id AND j.recruiter_id = v_recruiter)
     OR EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = s.user_id AND r.professional_id = v_recruiter AND r.deleted_at IS NULL)
     OR s.user_id = v_recruiter;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_recruiter, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_exp THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter reads job seekers with Open to work on plus their applicants: ' || v_n || ' of ' || v_seekers || ', expected ' || v_exp;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_recruiter) x;
  v_out := v_out || E'\n' || CASE WHEN v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in user still reads recruiter profiles (got ' || v_n || ')';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_job_seeker) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_seekers THEN 'ok   ' ELSE 'FAIL ' END || 'admin reads all ' || v_seekers || ' job seeker profiles (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM (SELECT user_id FROM public.profiles_professional) x;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_pros THEN 'ok   ' ELSE 'FAIL ' END || 'admin reads all ' || v_pros || ' rows of the professional table (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM public.professional_directory;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_pros THEN 'ok   ' ELSE 'FAIL ' END || 'admin sees all ' || v_pros || ' professionals in the directory (got ' || v_n || ')';
  SELECT count(*) INTO v_n FROM public.admin_job_seekers;
  v_out := v_out || E'\n' || CASE WHEN v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'admin job seeker view still returns rows (got ' || v_n || ')';
  RESET ROLE;

  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'professional_directory' AND column_name = 'work_email';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'professional_directory has no work_email column';
  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name = 'professional_directory' AND grantee IN ('anon', 'authenticated') AND privilege_type <> 'SELECT';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'professional_directory grants nothing but SELECT';
  v_out := v_out || E'\n' || CASE WHEN NOT has_table_privilege('anon', 'public.professional_directory', 'SELECT') AND NOT has_function_privilege('anon', 'public.seeker_resume_paths(uuid[])', 'EXECUTE') THEN 'ok   ' ELSE 'FAIL ' END || 'anon has no grant on the new view or function';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
