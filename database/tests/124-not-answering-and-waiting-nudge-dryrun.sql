DO $t$
DECLARE
  v_out text := '';
  v_pro uuid; v_a uuid; v_b uuid; v_n bigint; v_profiles bigint; v_refs bigint; v_notes bigint; v_flag boolean; v_res jsonb; v_cols bigint;
BEGIN
  SELECT count(*) INTO v_profiles FROM public.profiles_professional;
  SELECT count(*) INTO v_refs FROM public.referrals;
  SELECT count(*) INTO v_cols FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'professional_directory';
  SELECT p.user_id INTO v_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id
   WHERE u.role <> 'admin' AND p.deleted_at IS NULL AND p.open_for_referrals AND p.show_on_find
     AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.professional_id = p.user_id)
   ORDER BY u.created_at DESC LIMIT 1;
  SELECT u.id INTO v_a FROM public.users u WHERE u.deleted_at IS NULL AND u.id <> v_pro AND u.role <> 'admin' ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_b FROM public.users u WHERE u.deleted_at IS NULL AND u.id NOT IN (v_pro, v_a) AND u.role <> 'admin' ORDER BY u.created_at LIMIT 1;
  v_out := v_out || CASE WHEN v_pro IS NOT NULL AND v_a IS NOT NULL AND v_b IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'test accounts found; ';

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
    p.referral_needs,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::text ELSE p.company_domain END AS company_domain,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::text ELSE p.company_logo_url END AS company_logo_url,
    (SELECT count(*) FROM public.referrals r
      WHERE r.professional_id = p.user_id AND r.deleted_at IS NULL
        AND ((r.status = 'pending' AND r.created_at < now() - interval '7 days')
          OR (r.status = 'expired' AND r.pipeline_stage = 'expired' AND r.updated_at > now() - interval '30 days'))) >= 2 AS not_answering
  FROM public.profiles_professional p
  WHERE p.user_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));
  CREATE OR REPLACE FUNCTION public.run_daily_referral_maintenance()
   RETURNS jsonb
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $f$
  DECLARE
    v_reminded integer;
    v_expired integer;
    v_synced integer;
    v_nudged integer;
  BEGIN
    WITH due AS (
      SELECT r.id, r.professional_id, r.job_title
        FROM referrals r
       WHERE r.status = 'pending'
         AND r.created_at < now() - interval '11 days'
         AND r.created_at >= now() - interval '14 days'
         AND NOT EXISTS (SELECT 1 FROM notifications n
                          WHERE n.entity_id = r.id AND n.type = 'referral_expiring' AND n.user_id = r.professional_id)
    ), ins AS (
      INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
      SELECT professional_id, 'referral_expiring', 'Referral request expires soon',
             'A request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' expires in 3 days unless you reply.',
             'referral', id
        FROM due
      RETURNING 1
    )
    SELECT count(*) INTO v_reminded FROM ins;

    WITH due AS (
      SELECT r.id, r.requester_id, r.job_title
        FROM referrals r
       WHERE r.status = 'pending' AND r.deleted_at IS NULL
         AND r.created_at < now() - interval '5 days'
         AND r.created_at >= now() - interval '14 days'
         AND NOT EXISTS (SELECT 1 FROM notifications n
                          WHERE n.entity_id = r.id AND n.type = 'referral_waiting' AND n.user_id = r.requester_id)
    ), ins AS (
      INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
      SELECT requester_id, 'referral_waiting', 'No reply yet',
             'Your request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' has had no reply in 5 days. You can move it to someone who is active.',
             'referral', id
        FROM due
      RETURNING 1
    )
    SELECT count(*) INTO v_nudged FROM ins;

    WITH gone AS (
      UPDATE referrals
         SET status = 'expired', pipeline_stage = 'expired', progress = 0
       WHERE status = 'pending' AND created_at < now() - interval '14 days'
      RETURNING id, requester_id, professional_id, job_title
    ), ins AS (
      INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
      SELECT requester_id, 'referral_expired', 'Referral request expired',
             'Your request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' got no reply in 14 days. You can ask someone else.',
             'referral', id
        FROM gone
      UNION ALL
      SELECT professional_id, 'referral_expired', 'Referral request expired',
             'A request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' expired after 14 days without a reply.',
             'referral', id
        FROM gone
      RETURNING 1
    )
    SELECT count(*) / 2 INTO v_expired FROM ins;

    WITH fix AS (
      UPDATE profiles_professional pp
         SET referrals_used = public.referral_slots_used(pp.user_id),
             capacity_reset_at = date_trunc('month', now())
       WHERE pp.referrals_used IS DISTINCT FROM public.referral_slots_used(pp.user_id)
          OR pp.capacity_reset_at IS DISTINCT FROM date_trunc('month', now())
      RETURNING 1
    )
    SELECT count(*) INTO v_synced FROM fix;

    RETURN jsonb_build_object('reminded', v_reminded, 'expired', v_expired, 'slots_synced', v_synced, 'nudged', v_nudged);
  END;
  $f$;
  ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
  ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
    CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message', 'request_waiting'));

  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'professional_directory';
  v_out := v_out || CASE WHEN v_n = v_cols + 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the list gained exactly one new field; ';
  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_name = 'professional_directory' AND grantee = 'anon';
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors still cannot read the list; ';

  SET LOCAL session_replication_role = replica;
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, created_at, updated_at)
  VALUES (v_a, v_pro, 'Dry run role A', 'pending', 'requested', now() - interval '8 days', now() - interval '8 days');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS FALSE THEN 'ok   ' ELSE 'FAIL ' END || 'one slow request does not hide a referrer; ';
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, created_at, updated_at)
  VALUES (v_b, v_pro, 'Dry run role B', 'pending', 'requested', now() - interval '9 days', now() - interval '9 days');
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS TRUE THEN 'ok   ' ELSE 'FAIL ' END || 'two requests waiting over a week mark the referrer as not answering; ';
  UPDATE public.referrals SET status = 'expired', pipeline_stage = 'withdrawn', updated_at = now() WHERE professional_id = v_pro AND job_title = 'Dry run role B';
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS FALSE THEN 'ok   ' ELSE 'FAIL ' END || 'a withdrawn request does not count against the referrer; ';
  UPDATE public.referrals SET status = 'expired', pipeline_stage = 'expired', updated_at = now() WHERE professional_id = v_pro AND job_title = 'Dry run role B';
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS TRUE THEN 'ok   ' ELSE 'FAIL ' END || 'an expired request counts for 30 days; ';
  UPDATE public.referrals SET updated_at = now() - interval '31 days' WHERE professional_id = v_pro AND job_title = 'Dry run role B';
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS FALSE THEN 'ok   ' ELSE 'FAIL ' END || 'after 30 days the referrer is listed again; ';
  UPDATE public.referrals SET status = 'accepted', pipeline_stage = 'accepted' WHERE professional_id = v_pro AND job_title = 'Dry run role A';
  SELECT not_answering INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS FALSE THEN 'ok   ' ELSE 'FAIL ' END || 'answering clears the mark; ';
  PERFORM set_config('request.jwt.claims', '', true);
  SET LOCAL session_replication_role = origin;

  SELECT count(*) INTO v_notes FROM public.notifications WHERE type = 'referral_waiting';
  v_res := public.run_daily_referral_maintenance();
  SELECT count(*) INTO v_n FROM public.notifications WHERE type = 'referral_waiting';
  v_out := v_out || CASE WHEN (v_res->>'nudged')::int = v_n - v_notes AND v_res ? 'expired' THEN 'ok   ' ELSE 'FAIL ' END || 'the daily job told ' || (v_n - v_notes) || ' askers about requests waiting 5 days or more; ';
  v_res := public.run_daily_referral_maintenance();
  v_out := v_out || CASE WHEN (v_res->>'nudged')::int = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody is told twice about the same request; ';

  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('request_waiting', 'dryrun:waiting:1', 'pending');
    v_out := v_out || 'ok   a waiting-request email can be recorded; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL waiting-request email record raised (' || SQLERRM || '); ';
  END;
  SELECT count(*) INTO v_n FROM public.profiles_professional;
  v_out := v_out || CASE WHEN v_n = v_profiles THEN 'ok   ' ELSE 'FAIL ' END || 'no profile was added or removed (' || v_n || '); ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
