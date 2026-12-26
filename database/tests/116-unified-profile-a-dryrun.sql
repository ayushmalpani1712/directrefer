DO $t$
DECLARE
  v_out text := '';
  v_seeker uuid; v_pro uuid; v_rec uuid; v_n integer; v_m integer; v_before_s integer; v_before_p integer; v_flag boolean; v_flag2 boolean;
BEGIN
  CREATE OR REPLACE FUNCTION public.app_is_individual(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $h$
    SELECT EXISTS (
      SELECT 1 FROM public.users u
       WHERE u.id = p_id AND u.deleted_at IS NULL
         AND u.role IN ('job_seeker'::public.user_role, 'professional'::public.user_role)
    );
  $h$;
  
  CREATE OR REPLACE FUNCTION public.app_is_verified_professional(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $h$
    SELECT EXISTS (
      SELECT 1 FROM public.users u
       WHERE u.id = p_id AND u.deleted_at IS NULL
         AND u.role IN ('job_seeker'::public.user_role, 'professional'::public.user_role)
         AND u.professional_verified IS TRUE
    );
  $h$;
  
    
  REVOKE ALL ON FUNCTION public.app_is_individual(uuid) FROM PUBLIC, anon;
  REVOKE ALL ON FUNCTION public.app_is_verified_professional(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.app_is_individual(uuid) TO authenticated;
  GRANT EXECUTE ON FUNCTION public.app_is_verified_professional(uuid) TO authenticated;
  
  CREATE OR REPLACE FUNCTION public.app_professional_grace_ends()
  RETURNS timestamptz
  LANGUAGE sql IMMUTABLE
  SET search_path TO 'public', 'pg_temp'
  AS $h$
    SELECT timestamptz '2027-01-26 00:00:00+05:30';
  $h$;

  CREATE OR REPLACE FUNCTION public.app_is_approved_professional(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $h$
    SELECT EXISTS (
      SELECT 1 FROM public.users u
       WHERE u.id = p_id AND u.deleted_at IS NULL
         AND u.role IN ('job_seeker'::public.user_role, 'professional'::public.user_role)
         AND (u.professional_verified IS TRUE
              OR u.profile_reviewed_at IS NOT NULL
              OR (u.role = 'professional'::public.user_role
                  AND u.created_at < timestamptz '2026-12-27 00:00:00+05:30'
                  AND now() < public.app_professional_grace_ends()))
    );
  $h$;

  REVOKE ALL ON FUNCTION public.app_professional_grace_ends() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.app_professional_grace_ends() TO authenticated;

  REVOKE ALL ON FUNCTION public.app_is_approved_professional(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.app_is_approved_professional(uuid) TO authenticated;

  CREATE OR REPLACE FUNCTION public.app_available_for_referrals(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $h$
    SELECT public.app_is_approved_professional(p_id) AND EXISTS (
      SELECT 1 FROM public.profiles_professional p
       WHERE p.user_id = p_id AND p.deleted_at IS NULL
         AND p.open_for_referrals IS TRUE
         AND btrim(coalesce(p.company_name, '')) <> ''
         AND btrim(coalesce(p.job_title, '')) <> ''
    );
  $h$;

  REVOKE ALL ON FUNCTION public.app_available_for_referrals(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.app_available_for_referrals(uuid) TO authenticated;

  CREATE OR REPLACE FUNCTION public.keep_unapproved_profile_hidden()
   RETURNS trigger
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
  BEGIN
    IF (NEW.show_on_find IS DISTINCT FROM false OR NEW.open_for_referrals IS TRUE)
       AND NOT public.app_is_approved_professional(NEW.user_id) THEN
      NEW.show_on_find := false;
      NEW.open_for_referrals := false;
    END IF;
    RETURN NEW;
  END;
  $fn$;

  CREATE OR REPLACE FUNCTION public.app_hide_unapproved_professionals()
   RETURNS integer
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
  DECLARE
    v_n integer;
  BEGIN
    UPDATE public.profiles_professional p
       SET show_on_find = false, open_for_referrals = false
     WHERE (p.show_on_find IS DISTINCT FROM false OR p.open_for_referrals IS TRUE)
       AND NOT public.app_is_approved_professional(p.user_id);
    GET DIAGNOSTICS v_n = ROW_COUNT;
    RETURN v_n;
  END;
  $fn$;

  REVOKE ALL ON FUNCTION public.app_hide_unapproved_professionals() FROM PUBLIC, anon, authenticated;

  DROP TRIGGER IF EXISTS trg_0_pro_unapproved_hidden ON public.profiles_professional;
  CREATE TRIGGER trg_0_pro_unapproved_hidden BEFORE INSERT OR UPDATE ON public.profiles_professional
    FOR EACH ROW EXECUTE FUNCTION public.keep_unapproved_profile_hidden();

  UPDATE public.profiles_professional p
     SET show_on_find = false
   WHERE (p.show_on_find IS DISTINCT FROM false OR p.open_for_referrals IS TRUE)
     AND NOT public.app_is_approved_professional(p.user_id);

  CREATE OR REPLACE FUNCTION public.app_referral_target_check(p_professional uuid)
   RETURNS text
   LANGUAGE plpgsql
   STABLE SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
  DECLARE
    v_open boolean;
    v_capacity integer;
  BEGIN
    IF NOT public.app_is_approved_professional(p_professional) THEN
      RETURN 'not_professional';
    END IF;
    SELECT open_for_referrals, referral_capacity INTO v_open, v_capacity
      FROM public.profiles_professional WHERE user_id = p_professional;
    IF NOT FOUND OR v_open IS NOT TRUE THEN
      RETURN 'closed';
    END IF;
    IF public.referral_slots_used(p_professional) >= coalesce(v_capacity, 5) THEN
      RETURN 'full';
    END IF;
    RETURN 'ok';
  END;
  $fn$;

  ALTER POLICY profiles_job_seeker_select_scoped ON public.profiles_job_seeker
    USING (
      public.app_seeker_link(user_id)
      OR (is_open_to_work IS TRUE
          AND (public.my_role() = 'recruiter'::public.user_role
               OR public.app_is_approved_professional((SELECT auth.uid()))))
    );

  CREATE OR REPLACE FUNCTION public.app_can_see_user(p_id uuid)
   RETURNS boolean
   LANGUAGE sql
   STABLE SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
    SELECT auth.uid() IS NOT NULL AND (
      p_id = auth.uid()
      OR public.is_admin()
      OR EXISTS (SELECT 1 FROM public.profiles_professional p
                 WHERE p.user_id = p_id AND p.show_on_find IS NOT FALSE)
      OR EXISTS (SELECT 1 FROM public.referrals r
                 WHERE r.deleted_at IS NULL
                   AND ((r.requester_id = auth.uid() AND r.professional_id = p_id)
                     OR (r.professional_id = auth.uid() AND r.requester_id = p_id)))
      OR EXISTS (SELECT 1 FROM public.conversations c
                 WHERE (c.user_a_id = auth.uid() AND c.user_b_id = p_id)
                    OR (c.user_b_id = auth.uid() AND c.user_a_id = p_id))
      OR EXISTS (SELECT 1 FROM public.matches m
                 WHERE (m.candidate_id = auth.uid() AND m.professional_id = p_id)
                    OR (m.professional_id = auth.uid() AND m.candidate_id = p_id))
      OR EXISTS (SELECT 1 FROM public.company_members a
                 JOIN public.company_members b ON b.company_id = a.company_id
                 WHERE a.user_id = auth.uid() AND b.user_id = p_id)
      OR EXISTS (SELECT 1 FROM public.jobs j
                 WHERE j.recruiter_id = p_id AND j.deleted_at IS NULL
                   AND j.stage IN ('active'::public.job_stage, 'paused'::public.job_stage))
      OR EXISTS (SELECT 1 FROM public.applications a
                 JOIN public.jobs j ON j.id = a.job_id
                 WHERE (a.candidate_id = p_id AND j.recruiter_id = auth.uid())
                    OR (a.candidate_id = auth.uid() AND j.recruiter_id = p_id))
      OR EXISTS (SELECT 1 FROM public.screening_attempts s
                 LEFT JOIN public.jobs j ON j.id = s.job_id
                 LEFT JOIN public.screening_criteria k ON k.id = s.criteria_id
                 WHERE (s.candidate_id = p_id AND (j.recruiter_id = auth.uid() OR k.professional_id = auth.uid()))
                    OR (s.candidate_id = auth.uid() AND (j.recruiter_id = p_id OR k.professional_id = p_id OR s.reviewed_by = p_id)))
      OR ((public.my_role() = 'recruiter'::public.user_role OR public.app_is_approved_professional(auth.uid()))
          AND EXISTS (SELECT 1 FROM public.profiles_job_seeker s
                      WHERE s.user_id = p_id AND s.is_open_to_work IS TRUE))
    );
  $fn$;

  CREATE OR REPLACE FUNCTION public.enforce_single_active_profile()
   RETURNS trigger
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'extensions', 'pg_temp'
  AS $fn$
  DECLARE
    v_expected public.user_role;
    v_actual   public.user_role;
    v_other    text;
  BEGIN
    -- fire only on INSERT or on un-archiving (deleted_at NULL-ward transition)
    IF TG_OP = 'UPDATE' AND NOT (NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL) THEN
      RETURN NEW;
    END IF;
  
    v_expected := CASE TG_TABLE_NAME
      WHEN 'profiles_job_seeker'   THEN 'job_seeker'
      WHEN 'profiles_professional' THEN 'professional'
      WHEN 'profiles_recruiter'    THEN 'recruiter'
    END;
  
    SELECT role INTO v_actual FROM public.users WHERE id = NEW.user_id;
    IF v_actual IS DISTINCT FROM v_expected
       AND NOT (v_expected IN ('job_seeker', 'professional') AND v_actual IN ('job_seeker', 'professional')) THEN
      RAISE EXCEPTION 'single-role: % only accepts users whose role is % (user has %)',
        TG_TABLE_NAME, v_expected, COALESCE(v_actual::text, 'none')
        USING ERRCODE = '42501';
    END IF;
  
    SELECT t INTO v_other
    FROM (
      SELECT 'profiles_job_seeker' AS t
        FROM public.profiles_job_seeker WHERE user_id = NEW.user_id AND deleted_at IS NULL
      UNION ALL
      SELECT 'profiles_professional'
        FROM public.profiles_professional WHERE user_id = NEW.user_id AND deleted_at IS NULL
      UNION ALL
      SELECT 'profiles_recruiter'
        FROM public.profiles_recruiter WHERE user_id = NEW.user_id AND deleted_at IS NULL
    ) x
    WHERE x.t <> TG_TABLE_NAME
      AND (TG_TABLE_NAME = 'profiles_recruiter' OR x.t = 'profiles_recruiter')
    LIMIT 1;
  
    IF v_other IS NOT NULL THEN
      RAISE EXCEPTION 'single-role: user already has an active profile in % — one active profile per user', v_other
        USING ERRCODE = '42501';
    END IF;
  
    RETURN NEW;
  END;
  $fn$;
  
  CREATE OR REPLACE FUNCTION public.app_apply_verification(p_id uuid)
   RETURNS void
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
  DECLARE
    v record;
  BEGIN
    SELECT * INTO v FROM public.professional_verifications WHERE id = p_id;
    IF v IS NULL THEN RETURN; END IF;
    IF v.level = 'work_email' THEN
      IF v.status = 'active' THEN
        UPDATE public.users
           SET work_email = NULL,
               work_email_verified = true,
               work_verification_method = 'email_otp',
               professional_verified = CASE WHEN role IN ('job_seeker', 'professional') THEN true ELSE professional_verified END,
               recruiter_verified = CASE WHEN role = 'recruiter' THEN true ELSE recruiter_verified END,
               work_verified_at = v.verified_at,
               work_verification_expires_at = v.expires_at
         WHERE id = v.user_id;
      ELSIF v.status IN ('expired', 'revoked') THEN
        UPDATE public.users
           SET work_email_verified = false,
               professional_verified = CASE WHEN role IN ('job_seeker', 'professional') AND work_verification_method = 'email_otp' THEN false ELSE professional_verified END,
               recruiter_verified = CASE WHEN role = 'recruiter' AND work_verification_method = 'email_otp' THEN false ELSE recruiter_verified END,
               work_verification_method = CASE WHEN work_verification_method = 'email_otp' THEN NULL ELSE work_verification_method END,
               work_verification_expires_at = NULL
         WHERE id = v.user_id;
      END IF;
    ELSIF v.level = 'profile_review' THEN
      UPDATE public.users
         SET profile_reviewed_at = CASE WHEN v.status = 'active' THEN v.verified_at
                                        WHEN v.status IN ('expired', 'revoked') THEN NULL
                                        ELSE profile_reviewed_at END
       WHERE id = v.user_id;
    END IF;
    UPDATE public.profiles_professional
       SET show_on_find = false, open_for_referrals = false
     WHERE user_id = v.user_id
       AND (show_on_find IS DISTINCT FROM false OR open_for_referrals IS TRUE)
       AND NOT public.app_is_approved_professional(v.user_id);
    PERFORM public.app_recalc_trust(v.user_id);
  END;
  $fn$;
  
  CREATE OR REPLACE FUNCTION public.request_profile_review(p_note text DEFAULT NULL::text)
   RETURNS json
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $fn$
  DECLARE
    v_uid uuid := auth.uid();
    v_role text;
    v_linkedin text;
    v_company text;
    v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
    v_open record;
    v_id uuid;
  BEGIN
    IF v_uid IS NULL THEN
      RETURN json_build_object('success', false, 'message', 'Sign in to continue.');
    END IF;
    SELECT role::text, btrim(coalesce(linkedin, '')) INTO v_role, v_linkedin FROM public.users WHERE id = v_uid;
    IF v_role IS NULL OR v_role NOT IN ('job_seeker', 'professional') THEN
      RETURN json_build_object('success', false, 'message', 'Profile review is for individual accounts.');
    END IF;
    IF v_linkedin !~* '^(https?://)?([a-z]+\.)?linkedin\.com/in/[^/\s]+' THEN
      RETURN json_build_object('success', false, 'message', 'Add your LinkedIn profile link to your profile first.');
    END IF;
  
    SELECT id, status INTO v_open FROM public.professional_verifications
     WHERE user_id = v_uid AND level = 'profile_review' AND status IN ('active', 'pending_review', 'needs_info')
     LIMIT 1;
    IF v_open.status = 'active' THEN
      RETURN json_build_object('success', false, 'message', 'Your profile is already reviewed.');
    ELSIF v_open.status = 'pending_review' THEN
      RETURN json_build_object('success', false, 'message', 'Your profile is already with a reviewer.');
    ELSIF v_open.status = 'needs_info' THEN
      UPDATE public.professional_verifications
         SET status = 'pending_review', user_note = v_note, profile_url = v_linkedin, updated_at = now()
       WHERE id = v_open.id;
      PERFORM public.app_log_verification(v_open.id, 'needs_info', 'pending_review', 'More information sent', NULL);
      RETURN json_build_object('success', true, 'status', 'pending_review', 'message', 'Sent to a reviewer.');
    END IF;
  
    IF (SELECT count(*) FROM public.professional_verifications
         WHERE user_id = v_uid AND level = 'profile_review' AND created_at > now() - interval '30 days') >= 3 THEN
      RETURN json_build_object('success', false, 'message', 'You have asked for a review 3 times this month. Try again later.');
    END IF;
  
    SELECT nullif(btrim(coalesce(company_name, '')), '') INTO v_company FROM public.profiles_professional WHERE user_id = v_uid;
    INSERT INTO public.professional_verifications (user_id, level, status, company_name, profile_url, user_note)
    VALUES (v_uid, 'profile_review', 'pending_review', v_company, v_linkedin, v_note)
    RETURNING id INTO v_id;
    PERFORM public.app_log_verification(v_id, NULL, 'pending_review', 'Profile review requested', NULL);
    RETURN json_build_object('success', true, 'status', 'pending_review', 'message', 'Sent to a reviewer.');
  END;
  $fn$;
  

  SELECT count(*) INTO v_before_s FROM public.profiles_job_seeker;
  SELECT count(*) INTO v_before_p FROM public.profiles_professional;

  SELECT u.id INTO v_seeker FROM public.users u
   WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id) LIMIT 1;
  SELECT u.id INTO v_pro FROM public.users u
   WHERE u.role = 'professional' AND u.deleted_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker s WHERE s.user_id = u.id) LIMIT 1;
  SELECT u.id INTO v_rec FROM public.users u WHERE u.role = 'recruiter' AND u.deleted_at IS NULL LIMIT 1;

  v_out := v_out || CASE WHEN public.app_is_individual(v_seeker) AND public.app_is_individual(v_pro) AND NOT public.app_is_individual(v_rec) THEN 'ok   ' ELSE 'FAIL ' END || 'job seekers and professionals are individuals, recruiters are not; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.profiles_professional (user_id, company_name, job_title) VALUES (v_seeker, 'Acme', 'Engineer');
    v_out := v_out || 'ok   a job seeker can add a My Work section; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL job seeker could not add My Work (' || SQLERRM || '); ';
  END;
  BEGIN
    INSERT INTO public.profiles_recruiter (user_id, company_name, job_title) VALUES (v_seeker, 'Acme', 'HR');
    v_out := v_out || 'FAIL a job seeker could add a recruiter profile; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   a job seeker still cannot add a recruiter profile; ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET company_name = 'Hacked' WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody can edit another person''s My Work; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   nobody can edit another person''s My Work; ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_pro::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.profiles_job_seeker (user_id) VALUES (v_pro);
    v_out := v_out || 'ok   a professional can add a Looking For section; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL professional could not add Looking For (' || SQLERRM || '); ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_rec, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_rec::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.profiles_professional (user_id, company_name, job_title) VALUES (v_rec, 'Acme', 'HR');
    v_out := v_out || 'FAIL a recruiter could add a My Work section; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   a recruiter cannot add a My Work section; ';
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);

  v_out := v_out || CASE WHEN NOT public.app_available_for_referrals(v_seeker) THEN 'ok   ' ELSE 'FAIL ' END || 'company and job title alone do not make someone available for referrals; ';
  UPDATE public.profiles_professional SET open_for_referrals = true WHERE user_id = v_seeker;
  v_out := v_out || CASE WHEN NOT public.app_available_for_referrals(v_seeker) THEN 'ok   ' ELSE 'FAIL ' END || 'switching on without verification is still not enough; ';
  v_out := v_out || CASE WHEN (SELECT show_on_find IS FALSE AND open_for_referrals IS FALSE FROM public.profiles_professional WHERE user_id = v_seeker) THEN 'ok   ' ELSE 'FAIL ' END || 'an unapproved person stays out of Find professionals and cannot switch referrals on; ';
  v_out := v_out || CASE WHEN public.app_referral_target_check(v_seeker) = 'not_professional' THEN 'ok   ' ELSE 'FAIL ' END || 'an unapproved person cannot be sent a referral request; ';
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.profiles_professional p WHERE (p.show_on_find IS DISTINCT FROM false OR p.open_for_referrals IS TRUE) AND NOT public.app_is_approved_professional(p.user_id)) = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'no unapproved profile is left listed; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.profiles_job_seeker WHERE user_id <> v_seeker AND is_open_to_work IS TRUE;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);

  SELECT show_on_find, open_for_referrals INTO v_flag, v_flag2 FROM public.profiles_professional WHERE user_id = v_pro;
  UPDATE public.profiles_professional SET bio = bio WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN (SELECT show_on_find IS NOT DISTINCT FROM v_flag AND open_for_referrals IS NOT DISTINCT FROM v_flag2 FROM public.profiles_professional WHERE user_id = v_pro) AND public.app_is_approved_professional(v_pro) THEN 'ok   ' ELSE 'FAIL ' END || 'an existing professional keeps their listing and referral switch; ';

  UPDATE public.users SET professional_verified = true WHERE id = v_seeker;
  UPDATE public.profiles_professional SET open_for_referrals = true, show_on_find = true WHERE user_id = v_seeker;
  v_out := v_out || CASE WHEN (SELECT show_on_find IS TRUE AND open_for_referrals IS TRUE FROM public.profiles_professional WHERE user_id = v_seeker) AND public.app_referral_target_check(v_seeker) = 'ok' THEN 'ok   ' ELSE 'FAIL ' END || 'once verified, the person can switch on their listing and receive requests; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_m FROM public.profiles_job_seeker WHERE user_id <> v_seeker AND is_open_to_work IS TRUE;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  v_out := v_out || CASE WHEN v_m > v_n THEN 'ok   ' ELSE 'FAIL ' END || 'only an approved professional sees people who are open to work (' || v_n || ' before, ' || v_m || ' after); ';
  v_out := v_out || CASE WHEN public.app_available_for_referrals(v_seeker) THEN 'ok   ' ELSE 'FAIL ' END || 'verified plus switched on plus company and title is available; ';
  UPDATE public.profiles_professional SET open_for_referrals = false WHERE user_id = v_seeker;
  v_out := v_out || CASE WHEN NOT public.app_available_for_referrals(v_seeker) THEN 'ok   ' ELSE 'FAIL ' END || 'verified but switched off is not available; ';
  UPDATE public.profiles_professional SET open_for_referrals = true WHERE user_id = v_seeker;
  UPDATE public.users SET professional_verified = false WHERE id = v_seeker;
  UPDATE public.profiles_professional SET bio = bio WHERE user_id = v_seeker;
  v_out := v_out || CASE WHEN (SELECT show_on_find IS FALSE AND open_for_referrals IS FALSE FROM public.profiles_professional WHERE user_id = v_seeker) AND public.app_referral_target_check(v_seeker) = 'not_professional' THEN 'ok   ' ELSE 'FAIL ' END || 'losing approval hides the person and stops new requests; ';
  UPDATE public.users SET created_at = timestamptz '2027-01-05 00:00:00+05:30' WHERE id = v_pro;
  v_out := v_out || CASE WHEN NOT public.app_is_approved_professional(v_pro) THEN 'ok   ' ELSE 'FAIL ' END || 'the grace period covers only professional accounts that existed before the change; ';
  v_out := v_out || CASE WHEN public.app_hide_unapproved_professionals() >= 0 AND (SELECT show_on_find IS FALSE AND open_for_referrals IS FALSE FROM public.profiles_professional WHERE user_id = v_pro) THEN 'ok   ' ELSE 'FAIL ' END || 'the daily job hides a professional who is no longer approved; ';
  UPDATE public.users SET profile_reviewed_at = now() WHERE id = v_pro;
  v_out := v_out || CASE WHEN public.app_is_approved_professional(v_pro) THEN 'ok   ' ELSE 'FAIL ' END || 'an admin-approved profile review counts as approval; ';
  v_out := v_out || CASE WHEN public.app_professional_grace_ends() = timestamptz '2027-01-26 00:00:00+05:30' THEN 'ok   ' ELSE 'FAIL ' END || 'the grace period ends after 25 January 2027; ';
  v_out := v_out || CASE WHEN NOT public.app_is_verified_professional(v_rec) THEN 'ok   ' ELSE 'FAIL ' END || 'a recruiter never counts as a verified professional; ';

  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.profiles_job_seeker) = v_before_s + 1 AND (SELECT count(*) FROM public.profiles_professional) = v_before_p + 1 THEN 'ok   ' ELSE 'FAIL ' END || 'no existing profile row was removed; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
