DO $t$
DECLARE
  v_app uuid; v_r uuid; v_c uuid; v_other uuid; v_n int; v_out text := '';
BEGIN
  SELECT a.id, j.recruiter_id, a.candidate_id INTO v_app, v_r, v_c
    FROM public.applications a JOIN public.jobs j ON j.id = a.job_id LIMIT 1;
  SELECT id INTO v_other FROM public.users WHERE role::text = 'job_seeker' AND id NOT IN (v_r, v_c) AND deleted_at IS NULL LIMIT 1;

  CREATE POLICY applications_select_recruiter ON public.applications
    FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.recruiter_id = (SELECT auth.uid())) OR public.is_admin());

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_r, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_r::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.applications WHERE id = v_app;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter sees the application to their job; ';
  BEGIN
    UPDATE public.applications SET status = 'shortlisted' WHERE id = v_app;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter can shortlist; ';
    UPDATE public.applications SET status = 'accepted' WHERE id = v_app;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'recruiter can mark hired; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL recruiter update (' || SQLERRM || '); ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.applications;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'an unrelated user sees none (' || v_n || '); ';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_c::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.applications WHERE id = v_app;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the candidate still sees their own; ';
  BEGIN
    UPDATE public.applications SET status = 'accepted' WHERE id = v_app AND status <> 'accepted';
    UPDATE public.applications SET status = 'offered' WHERE id = v_app;
    v_out := v_out || 'FAIL candidate changed their own status; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   candidate cannot move their own application (' || SQLSTATE || '); ';
  END;
  RESET ROLE;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
