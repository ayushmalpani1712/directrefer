DO $t$
DECLARE
  v_out text := '';
  v_admin uuid; v_seeker uuid; v_other uuid; v_pro uuid; v_n bigint; v_text text;
  v_js_before text; v_pro_before text;
BEGIN
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT s.user_id INTO v_seeker FROM public.profiles_job_seeker s JOIN public.users u ON u.id = s.user_id
   WHERE u.role = 'job_seeker' AND s.deleted_at IS NULL ORDER BY u.created_at LIMIT 1;
  SELECT s.user_id INTO v_other FROM public.profiles_job_seeker s JOIN public.users u ON u.id = s.user_id
   WHERE u.role = 'job_seeker' AND s.deleted_at IS NULL AND s.user_id <> v_seeker ORDER BY u.created_at LIMIT 1;
  SELECT p.user_id INTO v_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id
   WHERE u.role <> 'admin' AND p.deleted_at IS NULL ORDER BY u.created_at LIMIT 1;
  SELECT md5(string_agg(s::text, '' ORDER BY s.user_id)) INTO v_js_before FROM public.profiles_job_seeker s WHERE s.user_id NOT IN (v_seeker, v_other);
  SELECT md5(string_agg(p::text, '' ORDER BY p.user_id)) INTO v_pro_before FROM public.profiles_professional p WHERE p.user_id NOT IN (v_pro);

  v_out := v_out || CASE WHEN v_admin IS NOT NULL AND v_seeker IS NOT NULL AND v_other IS NOT NULL AND v_pro IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'test accounts found; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles_job_seeker SET headline = 'dryrun before' WHERE user_id = v_seeker;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'before the change the admin cannot edit a job seeker section (' || v_n || '); ';
  UPDATE public.profiles_professional SET bio = 'dryrun before' WHERE user_id = v_pro;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'before the change the admin cannot edit a work section (' || v_n || '); ';
  RESET ROLE;

  DROP POLICY IF EXISTS js_update_admin ON public.profiles_job_seeker;
  CREATE POLICY js_update_admin ON public.profiles_job_seeker
    FOR UPDATE TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));
  DROP POLICY IF EXISTS pro_update_admin ON public.profiles_professional;
  CREATE POLICY pro_update_admin ON public.profiles_professional
    FOR UPDATE TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.profiles_job_seeker WHERE user_id = v_seeker;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the admin can read a job seeker section; ';
  BEGIN
    UPDATE public.profiles_job_seeker
       SET headline = 'dryrun headline', bio = 'dryrun bio', skills = ARRAY['One', 'Two'],
           experience = '[{"title":"T","org":"O","period":"2020","desc":"D"}]'::jsonb,
           education = '[{"school":"S","degree":"D","period":"2019","detail":""}]'::jsonb,
           certifications = '["C"]'::jsonb, languages = '["English"]'::jsonb, preferred_role = 'Role'
     WHERE user_id = v_seeker;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    SELECT headline INTO v_text FROM public.profiles_job_seeker WHERE user_id = v_seeker;
    v_out := v_out || CASE WHEN v_n = 1 AND v_text = 'dryrun headline' THEN 'ok   ' ELSE 'FAIL ' END || 'after the change the admin can edit a job seeker section; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL job seeker edit raised (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.profiles_professional
       SET bio = 'dryrun bio', department = 'Dept', years_experience = 4, skills = ARRAY['One'],
           referral_policy = 'Policy', experience = '[{"title":"T","org":"O","period":"2020","desc":"D"}]'::jsonb
     WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    SELECT bio INTO v_text FROM public.profiles_professional WHERE user_id = v_pro;
    v_out := v_out || CASE WHEN v_n = 1 AND v_text = 'dryrun bio' THEN 'ok   ' ELSE 'FAIL ' END || 'after the change the admin can edit a work section; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL work edit raised (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.users SET full_name = 'Dryrun Name', mobile = '9000000000', city = 'Pune', state = 'Maharashtra', country = 'India', linkedin = 'https://www.linkedin.com/in/dryrun' WHERE id = v_seeker;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the admin can edit name, phone, place and LinkedIn; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL account edit raised (' || SQLERRM || '); ';
  END;
  BEGIN
    INSERT INTO public.admin_logs (admin_id, action, target_id, details) VALUES (v_admin, 'edited_profile', v_seeker, '{"fields":"headline"}'::jsonb);
    v_out := v_out || 'ok   the edit is written to the admin history; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL admin history raised (' || SQLERRM || '); ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles_job_seeker SET headline = 'hacked' WHERE user_id = v_seeker;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a normal user still cannot edit another job seeker (' || v_n || '); ';
  UPDATE public.profiles_professional SET bio = 'hacked' WHERE user_id = v_pro;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a normal user still cannot edit another work section (' || v_n || '); ';
  UPDATE public.profiles_job_seeker SET headline = headline WHERE user_id = v_other;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a normal user can still edit their own profile; ';
  RESET ROLE;

  v_out := v_out || CASE WHEN (SELECT md5(string_agg(s::text, '' ORDER BY s.user_id)) FROM public.profiles_job_seeker s WHERE s.user_id NOT IN (v_seeker, v_other)) IS NOT DISTINCT FROM v_js_before THEN 'ok   ' ELSE 'FAIL ' END || 'no other job seeker row changed; ';
  v_out := v_out || CASE WHEN (SELECT md5(string_agg(p::text, '' ORDER BY p.user_id)) FROM public.profiles_professional p WHERE p.user_id NOT IN (v_pro)) IS NOT DISTINCT FROM v_pro_before THEN 'ok   ' ELSE 'FAIL ' END || 'no other work row changed; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
