DO $t$
DECLARE
  v_acc record; v_pen record; v_out text := ''; v_stage text; v_prog int; v_j jsonb; v_rate_before numeric; v_rate_after numeric;
BEGIN
  EXECUTE $ddl0$ALTER TABLE public.profiles_recruiter ADD CONSTRAINT profiles_recruiter_no_work_email CHECK (work_email IS NULL)$ddl0$;
  EXECUTE $ddl1$ALTER TABLE public.referrals ADD CONSTRAINT referrals_pipeline_stage_check CHECK (pipeline_stage IS NULL OR pipeline_stage IN ('requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'withdrawn', 'expired', 'closed'))$ddl1$;
  EXECUTE $ddl2$CREATE OR REPLACE FUNCTION public.guard_referrals()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_check text;
  v_actor text;
  v_move text;
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.requester_id = NEW.professional_id THEN
      RAISE EXCEPTION 'You cannot request a referral from yourself' USING ERRCODE = '42501';
    END IF;
    v_check := public.app_referral_target_check(NEW.professional_id);
    IF v_check = 'not_professional' THEN
      RAISE EXCEPTION 'Referral requests can only go to professionals' USING ERRCODE = '42501';
    ELSIF v_check = 'closed' THEN
      RAISE EXCEPTION 'This professional is not taking referral requests right now' USING ERRCODE = 'P0001';
    ELSIF v_check = 'full' THEN
      RAISE EXCEPTION 'This professional has no referral slots left this month' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.referrals r
       WHERE r.requester_id = NEW.requester_id
         AND r.professional_id = NEW.professional_id
         AND lower(btrim(r.job_title)) = lower(btrim(NEW.job_title))
         AND r.status NOT IN ('rejected', 'expired')
    ) THEN
      RAISE EXCEPTION 'You already have an open request with this professional for this role' USING ERRCODE = '23505';
    END IF;
    NEW.status := 'pending';
    NEW.pipeline_stage := 'requested';
    NEW.progress := 15;
    NEW.pass_reason := NULL;
    NEW.deleted_at := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - ARRAY['status', 'pipeline_stage', 'progress', 'pass_reason', 'updated_at'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['status', 'pipeline_stage', 'progress', 'pass_reason', 'updated_at']) THEN
    RAISE EXCEPTION 'Only the referral status can change after a request is sent' USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.pipeline_stage IS NOT DISTINCT FROM OLD.pipeline_stage
     AND NEW.progress IS NOT DISTINCT FROM OLD.progress
     AND NEW.pass_reason IS NOT DISTINCT FROM OLD.pass_reason THEN
    RETURN NEW;
  END IF;

  IF v_uid = OLD.professional_id THEN
    v_actor := 'professional';
  ELSIF v_uid = OLD.requester_id THEN
    v_actor := 'requester';
  ELSE
    RAISE EXCEPTION 'Not your referral' USING ERRCODE = '42501';
  END IF;

  v_move := CASE
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'pending'
         AND NEW.pipeline_stage = 'under_review' AND coalesce(OLD.pipeline_stage, '') <> 'under_review' THEN 'review'
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN 'accept'
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'rejected' THEN 'decline'
    WHEN v_actor = 'professional' AND OLD.status = 'accepted' AND NEW.status = 'referral_submitted' THEN 'submit'
    WHEN v_actor = 'requester' AND OLD.status = 'pending' AND NEW.status = 'expired' THEN 'cancel'
    WHEN v_actor = 'requester' AND OLD.status = 'referral_submitted' AND NEW.status = 'application_submitted' THEN 'mark_applied'
    WHEN v_actor = 'requester' AND OLD.status = 'application_submitted' AND NEW.status = 'application_submitted'
         AND NEW.pipeline_stage = 'interviewing'
         AND coalesce(OLD.pipeline_stage, 'application_submitted') = 'application_submitted' THEN 'interview'
    WHEN v_actor = 'requester' AND OLD.status = 'application_submitted' AND NEW.status = 'application_submitted'
         AND NEW.pipeline_stage = 'hired'
         AND coalesce(OLD.pipeline_stage, 'application_submitted') IN ('application_submitted', 'interviewing') THEN 'hired'
    WHEN v_actor = 'requester' AND OLD.status = 'application_submitted' AND NEW.status = 'application_submitted'
         AND NEW.pipeline_stage = 'not_selected'
         AND coalesce(OLD.pipeline_stage, 'application_submitted') IN ('application_submitted', 'interviewing') THEN 'not_selected'
    WHEN v_actor = 'requester' AND OLD.status = 'application_submitted' AND NEW.status = 'application_submitted'
         AND NEW.pipeline_stage = 'closed'
         AND coalesce(OLD.pipeline_stage, 'application_submitted') IN ('application_submitted', 'interviewing') THEN 'close'
    ELSE NULL
  END;

  IF v_move IS NULL THEN
    RAISE EXCEPTION 'This referral cannot move from % to %', OLD.status, NEW.status USING ERRCODE = '42501';
  END IF;

  IF v_move <> 'decline' THEN
    NEW.pass_reason := OLD.pass_reason;
  END IF;

  NEW.pipeline_stage := CASE v_move
    WHEN 'review' THEN 'under_review'
    WHEN 'accept' THEN 'accepted'
    WHEN 'decline' THEN 'closed'
    WHEN 'submit' THEN 'referral_submitted'
    WHEN 'cancel' THEN 'withdrawn'
    WHEN 'mark_applied' THEN 'application_submitted'
    WHEN 'interview' THEN 'interviewing'
    WHEN 'hired' THEN 'hired'
    WHEN 'not_selected' THEN 'not_selected'
    WHEN 'close' THEN 'closed'
  END;
  NEW.progress := CASE v_move
    WHEN 'review' THEN 35
    WHEN 'accept' THEN 75
    WHEN 'decline' THEN 0
    WHEN 'submit' THEN 85
    WHEN 'cancel' THEN 0
    WHEN 'mark_applied' THEN 95
    WHEN 'interview' THEN 97
    WHEN 'hired' THEN 100
    WHEN 'not_selected' THEN 100
    WHEN 'close' THEN 100
  END;
  RETURN NEW;
END;
$fn$;$ddl2$;
  EXECUTE $ddl3$ALTER TABLE public.profiles_professional ADD COLUMN show_on_leaderboard boolean NOT NULL DEFAULT false$ddl3$;
  EXECUTE $ddl4$GRANT INSERT (show_on_leaderboard), UPDATE (show_on_leaderboard) ON public.profiles_professional TO authenticated$ddl4$;
  EXECUTE $ddl5$CREATE OR REPLACE FUNCTION public.top_referrers(p_days integer DEFAULT 90)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  WITH counted AS (
    SELECT r.professional_id, r.requester_id, r.updated_at
      FROM referrals r
      JOIN users q ON q.id = r.requester_id
     WHERE r.status = 'application_submitted'
       AND r.deleted_at IS NULL
       AND q.deleted_at IS NULL
       AND q.created_at <= r.updated_at - interval '7 days'
  ), pairs AS (
    SELECT professional_id, requester_id, date_trunc('month', updated_at) AS bucket, max(updated_at) AS confirmed_at
      FROM counted
     GROUP BY professional_id, requester_id, date_trunc('month', updated_at)
  ), totals AS (
    SELECT professional_id,
           count(*) FILTER (WHERE coalesce(p_days, 0) <= 0 OR confirmed_at > now() - make_interval(days => p_days)) AS in_period
      FROM pairs
     GROUP BY professional_id
  ), qualified AS (
    SELECT count(*)::integer AS n FROM totals
  ), listed AS (
    SELECT btrim(split_part(btrim(u.full_name), ' ', 1) || ' ' ||
             CASE WHEN position(' ' IN btrim(u.full_name)) > 0
                  THEN upper(left(split_part(btrim(u.full_name), ' ', 2), 1)) || '.' ELSE '' END) AS name,
           u.slug,
           CASE WHEN pp.hide_company THEN NULL ELSE nullif(btrim(pp.company_name), '') END AS company,
           coalesce(u.work_email_verified, false) AS work_email_checked,
           t.in_period::integer AS confirmed,
           pp.avg_reply_hours AS reply_hours,
           (u.id = auth.uid()) AS is_me
      FROM totals t
      JOIN profiles_professional pp ON pp.user_id = t.professional_id
      JOIN users u ON u.id = t.professional_id
     WHERE pp.show_on_leaderboard
       AND pp.open_for_referrals IS NOT FALSE
       AND pp.deleted_at IS NULL
       AND u.deleted_at IS NULL
       AND t.in_period > 0
     ORDER BY t.in_period DESC, coalesce(u.work_email_verified, false) DESC, pp.avg_reply_hours ASC NULLS LAST, u.created_at ASC
     LIMIT 50
  )
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object(
    'needed', 5,
    'qualified', (SELECT n FROM qualified),
    'open', (SELECT n FROM qualified) >= 5,
    'rows', CASE WHEN (SELECT n FROM qualified) >= 5
                 THEN coalesce((SELECT jsonb_agg(to_jsonb(l)) FROM listed l), '[]'::jsonb)
                 ELSE '[]'::jsonb END
  ) END;
$fn$;$ddl5$;
  EXECUTE $ddl6$REVOKE ALL ON FUNCTION public.top_referrers(integer) FROM PUBLIC, anon$ddl6$;
  EXECUTE $ddl7$GRANT EXECUTE ON FUNCTION public.top_referrers(integer) TO authenticated, service_role$ddl7$;

  SELECT id, requester_id, professional_id INTO v_acc FROM public.referrals WHERE status = 'accepted' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id, requester_id, professional_id INTO v_pen FROM public.referrals WHERE status = 'pending' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT response_rate INTO v_rate_before FROM public.profiles_professional WHERE user_id = v_pen.professional_id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_acc.professional_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_acc.professional_id::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.referrals SET status = 'referral_submitted' WHERE id = v_acc.id;
  SELECT pipeline_stage INTO v_stage FROM public.referrals WHERE id = v_acc.id;
  v_out := v_out || '1 referrer submits=' || (v_stage = 'referral_submitted') || ' ; ';
  BEGIN
    UPDATE public.referrals SET status = 'application_submitted' WHERE id = v_acc.id;
    v_out := v_out || '2 referrer cannot confirm=false ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '2 referrer cannot confirm=true ; ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET show_on_leaderboard = true WHERE user_id = v_acc.professional_id;
    v_out := v_out || '3 referrer opts in=' || (SELECT show_on_leaderboard FROM public.profiles_professional WHERE user_id = v_acc.professional_id) || ' ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '3 referrer opts in=false(' || left(SQLERRM, 60) || ') ; ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_acc.requester_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_acc.requester_id::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.referrals SET status = 'application_submitted' WHERE id = v_acc.id;
  SELECT pipeline_stage, progress INTO v_stage, v_prog FROM public.referrals WHERE id = v_acc.id;
  v_out := v_out || '4 asker confirms=' || (v_stage = 'application_submitted' AND v_prog = 95) || ' ; ';
  BEGIN
    UPDATE public.referrals SET pipeline_stage = 'banana' WHERE id = v_acc.id;
    v_out := v_out || '5 unknown step refused=false ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '5 unknown step refused=true ; ';
  END;
  UPDATE public.referrals SET pipeline_stage = 'interviewing' WHERE id = v_acc.id;
  SELECT pipeline_stage, progress INTO v_stage, v_prog FROM public.referrals WHERE id = v_acc.id;
  v_out := v_out || '6 asker marks interviewing=' || (v_stage = 'interviewing' AND v_prog = 97) || ' ; ';
  UPDATE public.referrals SET pipeline_stage = 'hired' WHERE id = v_acc.id;
  SELECT pipeline_stage, progress INTO v_stage, v_prog FROM public.referrals WHERE id = v_acc.id;
  v_out := v_out || '7 asker records offer=' || (v_stage = 'hired' AND v_prog = 100) || ' ; ';
  BEGIN
    UPDATE public.referrals SET pipeline_stage = 'closed' WHERE id = v_acc.id;
    v_out := v_out || '8 result cannot be erased=false ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '8 result cannot be erased=true ; ';
  END;
  BEGIN
    UPDATE public.referrals SET pipeline_stage = 'interviewing' WHERE id = v_acc.id;
    v_out := v_out || '9 cannot go backwards=false ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '9 cannot go backwards=true ; ';
  END;
  v_j := public.top_referrers(90);
  v_out := v_out || '10 board answers=' || (v_j ? 'qualified' AND v_j ? 'rows' AND (v_j->>'needed')::int = 5) || ' qualified=' || (v_j->>'qualified') || ' open=' || (v_j->>'open') || ' rows=' || jsonb_array_length(v_j->'rows') || ' ; ';
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pen.requester_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_pen.requester_id::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.referrals SET status = 'expired' WHERE id = v_pen.id;
  SELECT pipeline_stage INTO v_stage FROM public.referrals WHERE id = v_pen.id;
  RESET ROLE;
  SELECT response_rate INTO v_rate_after FROM public.profiles_professional WHERE user_id = v_pen.professional_id;
  v_out := v_out || '11 withdraw saved as withdrawn=' || (v_stage = 'withdrawn') || ' ; 12 withdraw does not hurt reply rate=' || (v_rate_after IS NOT DISTINCT FROM v_rate_before) || ' ; ';

  BEGIN
    UPDATE public.profiles_recruiter SET work_email = 'someone@example.com' WHERE user_id = (SELECT user_id FROM public.profiles_recruiter LIMIT 1);
    v_out := v_out || '13 recruiter work email refused=false ; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || '13 recruiter work email refused=true ; ';
  END;
  v_out := v_out || '14 visitors cannot call board=' || (NOT has_function_privilege('anon', 'public.top_referrers(integer)', 'execute')) || ' ; ';
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  v_out := v_out || '15 existing rows fit new rule=' || (SELECT count(*) = 0 FROM public.referrals WHERE pipeline_stage IS NOT NULL AND pipeline_stage NOT IN ('requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'withdrawn', 'expired', 'closed')) || ' ; ';

  RAISE EXCEPTION 'DRYRUN121 %', v_out;
END $t$;
