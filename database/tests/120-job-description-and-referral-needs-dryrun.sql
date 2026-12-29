DO $t$
DECLARE
  v_out text := '';
  v_seeker uuid; v_pro uuid; v_ref uuid; v_n bigint; v_text text; v_arr text[];
BEGIN
  SELECT p.user_id INTO v_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id
   WHERE u.role <> 'admin' AND p.deleted_at IS NULL AND p.open_for_referrals AND p.show_on_find
     AND btrim(coalesce(p.company_name, '')) <> '' AND btrim(coalesce(p.job_title, '')) <> ''
     AND p.referrals_used < p.referral_capacity
   ORDER BY u.created_at DESC LIMIT 1;
  SELECT u.id INTO v_seeker FROM public.users u
   WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND u.id <> v_pro
     AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.requester_id = u.id)
   ORDER BY u.created_at LIMIT 1;
  v_out := v_out || CASE WHEN v_seeker IS NOT NULL AND v_pro IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'test accounts found; ';

ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS job_description text;
ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_job_description_check;
ALTER TABLE public.referrals ADD CONSTRAINT referrals_job_description_check
  CHECK (job_description IS NULL OR char_length(job_description) BETWEEN 1 AND 6000);
GRANT INSERT (job_description) ON public.referrals TO authenticated;

ALTER TABLE public.profiles_professional ADD COLUMN IF NOT EXISTS referral_needs text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles_professional DROP CONSTRAINT IF EXISTS profiles_professional_referral_needs_check;
ALTER TABLE public.profiles_professional ADD CONSTRAINT profiles_professional_referral_needs_check
  CHECK (referral_needs <@ ARRAY['job_link', 'job_id', 'job_description', 'linkedin', 'notice_period']::text[]
         AND cardinality(referral_needs) <= 5);
GRANT INSERT (referral_needs), UPDATE (referral_needs) ON public.profiles_professional TO authenticated;

CREATE OR REPLACE VIEW public.professional_directory
WITH (security_invoker = false, security_barrier = true) AS
SELECT
  p.user_id,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::text ELSE p.company_name END AS company_name,
  p.job_title,
  p.department,
  p.years_experience,
  p.open_for_referrals,
  p.referral_capacity,
  p.referrals_used,
  p.referral_policy,
  p.bio,
  p.skills,
  p.response_rate,
  p.avg_reply_hours,
  p.success_rate,
  p.rating,
  p.review_count,
  p.github_url,
  p.open_positions,
  p.is_open_to_work,
  p.college,
  p.banner_style,
  p.show_on_find,
  p.avatar_color,
  p.capacity_reset_at,
  p.profile_completeness,
  p.deleted_at,
  p.updated_at,
  p.hide_company,
  p.languages,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::jsonb ELSE p.experience END AS experience,
  btrim(COALESCE(p.company_name, ''::text)) <> ''::text AND btrim(COALESCE(p.job_title, ''::text)) <> ''::text AS listed,
  p.referral_needs
FROM public.profiles_professional p
WHERE p.user_id IS NOT NULL
  AND auth.uid() IS NOT NULL
  AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));



  SELECT array_to_string(reloptions, ',') INTO v_text FROM pg_class WHERE oid = 'public.professional_directory'::regclass;
  v_out := v_out || CASE WHEN v_text LIKE '%security_barrier=true%' AND v_text LIKE '%security_invoker=false%' THEN 'ok   ' ELSE 'FAIL ' END || 'the directory keeps its safety settings; ';
  SELECT relacl::text INTO v_text FROM pg_class WHERE oid = 'public.professional_directory'::regclass;
  v_out := v_out || CASE WHEN v_text LIKE '%authenticated=r/%' AND v_text NOT LIKE '%anon=%' THEN 'ok   ' ELSE 'FAIL ' END || 'the directory keeps its permissions; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.referrals (requester_id, professional_id, job_title, job_url, job_ref, job_description, note, policy_acknowledged, pipeline_stage, status, progress)
    VALUES (v_seeker, v_pro, 'Dryrun role 120', 'https://example.com/jobs/1', 'REQ-120', 'Dryrun job description', 'Dryrun note that is long enough to pass.', true, 'requested', 'pending', 15)
    RETURNING id INTO v_ref;
    SELECT job_description INTO v_text FROM public.referrals WHERE id = v_ref;
    v_out := v_out || CASE WHEN v_text = 'Dryrun job description' THEN 'ok   ' ELSE 'FAIL ' END || 'a person can send a request with a job description and read it back; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL request with job description raised (' || SQLERRM || '); ';
  END;
  BEGIN
    INSERT INTO public.referrals (requester_id, professional_id, job_title, job_description, note, policy_acknowledged, pipeline_stage, status, progress)
    VALUES (v_seeker, v_pro, 'Dryrun role 120 long', repeat('a', 6001), 'Dryrun note that is long enough to pass.', true, 'requested', 'pending', 15);
    v_out := v_out || 'FAIL a job description that is too long was accepted; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   a job description that is too long is refused; ';
            WHEN OTHERS THEN v_out := v_out || 'FAIL long job description raised something else (' || SQLERRM || '); ';
  END;
  SELECT referral_needs INTO v_arr FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_arr = '{}'::text[] THEN 'ok   ' ELSE 'FAIL ' END || 'the checklist starts empty for an existing referrer; ';
  UPDATE public.profiles_professional SET referral_needs = ARRAY['job_id'] WHERE user_id = v_pro;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a person cannot change someone else''s checklist (' || v_n || '); ';
  SELECT count(*) INTO v_n FROM public.professional_directory WHERE listed AND company_name IS NOT NULL;
  v_out := v_out || CASE WHEN v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the directory still lists referrers (' || v_n || '); ';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_pro::text, true);
  SET LOCAL ROLE authenticated;
  SELECT job_description INTO v_text FROM public.referrals WHERE id = v_ref;
  v_out := v_out || CASE WHEN v_text = 'Dryrun job description' THEN 'ok   ' ELSE 'FAIL ' END || 'the referrer can read the job description; ';
  BEGIN
    UPDATE public.profiles_professional SET referral_needs = ARRAY['job_link', 'job_id'] WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a referrer can set their own checklist; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL checklist save raised (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET referral_needs = ARRAY['bogus'] WHERE user_id = v_pro;
    v_out := v_out || 'FAIL an unknown checklist item was accepted; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   an unknown checklist item is refused; ';
            WHEN OTHERS THEN v_out := v_out || 'FAIL unknown item raised something else (' || SQLERRM || '); ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  SET LOCAL ROLE authenticated;
  SELECT referral_needs INTO v_arr FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_arr = ARRAY['job_link', 'job_id'] THEN 'ok   ' ELSE 'FAIL ' END || 'other people can see the referrer''s checklist; ';
  RESET ROLE;

  SET LOCAL ROLE anon;
  BEGIN
    SELECT count(*) INTO v_n FROM public.professional_directory;
    v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a signed-out visitor sees nothing in the directory (' || v_n || '); ';
  EXCEPTION WHEN insufficient_privilege THEN v_out := v_out || 'ok   a signed-out visitor cannot read the directory; ';
  END;
  RESET ROLE;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
