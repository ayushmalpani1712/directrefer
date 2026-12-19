-- Dry-run for migration 101. Adds the column, checks it, removes it, then
-- raises so the whole transaction is undone. Nothing is kept.
DO $test$
DECLARE
  v_out text := '';
  v_seeker uuid;
  v_pro uuid;
  v_other uuid;
  v_before int;
  v_n int;
  v_id uuid;
  v_id2 uuid;
  v_url text;
  v_err text;
  v_title text := 'Dry run 101 ' || clock_timestamp()::text;
  v_good text := 'https://careers.example.com/jobs/123?ref=a';
BEGIN
  SELECT count(*) INTO v_before FROM public.referrals;

  EXECUTE $q$ALTER TABLE public.referrals ADD COLUMN job_url text$q$;
  EXECUTE $q$ALTER TABLE public.referrals ADD CONSTRAINT referrals_job_url_check
    CHECK (job_url IS NULL OR (char_length(job_url) <= 2000 AND job_url ~* '^https?://[^[:space:]<>"]+$'))$q$;

  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='referrals' AND column_name='job_url' AND data_type='text' AND is_nullable='YES';
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the column exists, is text and is optional';
  EXECUTE 'SELECT count(*) FROM public.referrals WHERE job_url IS NULL' INTO v_n;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'all ' || v_before || ' existing requests are untouched and have no link';
  v_out := v_out || E'\n' || CASE WHEN has_column_privilege('authenticated','public.referrals','job_url','INSERT') AND has_column_privilege('authenticated','public.referrals','job_url','SELECT') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in users may save and read the link';

  SELECT u.id INTO v_pro FROM public.users u
   WHERE u.role = 'professional' AND u.deleted_at IS NULL AND public.app_referral_target_check(u.id) = 'ok'
   ORDER BY u.created_at LIMIT 1;
  IF v_pro IS NULL THEN
    SELECT u.id INTO v_pro FROM public.users u
     WHERE u.role = 'professional' AND u.deleted_at IS NULL AND public.app_referral_target_check(u.id) NOT IN ('not_professional','closed','full')
     ORDER BY u.created_at LIMIT 1;
  END IF;
  SELECT u.id INTO v_seeker FROM public.users u
   WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL
   ORDER BY (SELECT count(*) FROM public.referrals r WHERE r.requester_id = u.id AND r.created_at > now() - interval '31 days'), u.created_at LIMIT 1;
  SELECT u.id INTO v_other FROM public.users u
   WHERE u.role <> 'admin' AND u.deleted_at IS NULL AND u.id NOT IN (v_pro, v_seeker) ORDER BY u.created_at LIMIT 1;
  v_out := v_out || E'\n' || CASE WHEN v_pro IS NOT NULL AND v_seeker IS NOT NULL AND v_other IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'found a job seeker, a professional taking requests and a third account to test with';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  BEGIN
    EXECUTE 'INSERT INTO public.referrals (requester_id, professional_id, job_title, job_url, status, pipeline_stage, progress) VALUES ($1,$2,$3,$4,''pending'',''requested'',15) RETURNING id, job_url'
      INTO v_id, v_url USING v_seeker, v_pro, v_title, v_good;
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ' ' || SQLERRM;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_id IS NOT NULL AND v_url = v_good THEN 'ok   ' ELSE 'FAIL ' END || 'a job seeker can send a request with a job link (' || v_err || ')';

  BEGIN
    EXECUTE 'INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, progress) VALUES ($1,$2,$3,''pending'',''requested'',15) RETURNING id'
      INTO v_id2 USING v_seeker, v_pro, v_title || ' b';
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ' ' || SQLERRM;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_id2 IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'a request with no link still works, as the current app sends it (' || v_err || ')';

  BEGIN
    EXECUTE 'INSERT INTO public.referrals (requester_id, professional_id, job_title, job_url, status, pipeline_stage, progress) VALUES ($1,$2,$3,$4,''pending'',''requested'',15)'
      USING v_seeker, v_pro, v_title || ' c', 'javascript:alert(1)';
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '23514' THEN 'ok   ' ELSE 'FAIL ' END || 'a script link is refused (' || v_err || ')';

  BEGIN
    EXECUTE 'INSERT INTO public.referrals (requester_id, professional_id, job_title, job_url, status, pipeline_stage, progress) VALUES ($1,$2,$3,$4,''pending'',''requested'',15)'
      USING v_seeker, v_pro, v_title || ' d', 'https://example.com/a b';
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '23514' THEN 'ok   ' ELSE 'FAIL ' END || 'a link with a space in it is refused (' || v_err || ')';

  BEGIN
    EXECUTE 'INSERT INTO public.referrals (requester_id, professional_id, job_title, job_url, status, pipeline_stage, progress) VALUES ($1,$2,$3,$4,''pending'',''requested'',15)'
      USING v_seeker, v_pro, v_title || ' e', 'https://example.com/' || repeat('a', 2000);
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '23514' THEN 'ok   ' ELSE 'FAIL ' END || 'a link over 2000 characters is refused (' || v_err || ')';

  BEGIN
    EXECUTE 'UPDATE public.referrals SET job_url = $2 WHERE id = $1' USING v_id, 'https://evil.example.com/x';
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'the job seeker cannot change the link after sending (' || v_err || ')';

  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_pro::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE 'SELECT job_url FROM public.referrals WHERE id = $1' INTO v_url USING v_id;
  v_out := v_out || E'\n' || CASE WHEN v_url = v_good THEN 'ok   ' ELSE 'FAIL ' END || 'the professional who received the request can read the link';
  BEGIN
    EXECUTE 'UPDATE public.referrals SET job_url = $2 WHERE id = $1' USING v_id, 'https://evil.example.com/x';
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE;
  END;
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'the professional cannot change the link (' || v_err || ')';
  BEGIN
    EXECUTE 'UPDATE public.referrals SET status = ''accepted'' WHERE id = $1' USING v_id;
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ' ' || SQLERRM;
  END;
  EXECUTE 'SELECT job_url FROM public.referrals WHERE id = $1' INTO v_url USING v_id;
  v_out := v_out || E'\n' || CASE WHEN v_err = 'no error' AND v_url = v_good THEN 'ok   ' ELSE 'FAIL ' END || 'accepting the request still works and keeps the link (' || v_err || ')';

  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE 'SELECT count(*) FROM public.referrals WHERE id = $1' INTO v_n USING v_id;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a third signed-in account cannot see the request or its link';

  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  EXECUTE 'SELECT count(*) FROM public.referrals' INTO v_n;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a signed-out visitor sees no requests';

  EXECUTE $q$ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_job_url_check$q$;
  EXECUTE $q$ALTER TABLE public.referrals DROP COLUMN IF EXISTS job_url$q$;
  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='referrals' AND column_name='job_url';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the rollback removes the column';

  RAISE EXCEPTION 'DRYRUN RESULT (everything undone):%', v_out;
END
$test$;
