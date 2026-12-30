DO $t$
DECLARE
  v_out text := '';
  v_pro uuid; v_a uuid; v_b uuid; v_ref uuid; v_conv uuid; v_n bigint; v_profiles bigint; v_refs bigint; v_cols bigint; v_flag boolean; v_r integer; v_q integer; v_msg text;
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

  ALTER TABLE public.profiles_professional ADD COLUMN IF NOT EXISTS open_to_freshers boolean NOT NULL DEFAULT false;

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
          OR (r.status = 'expired' AND r.pipeline_stage = 'expired' AND r.updated_at > now() - interval '30 days'))) >= 2 AS not_answering,
    p.open_to_freshers,
    (SELECT count(*) FROM public.referrals r
      WHERE r.professional_id = p.user_id AND r.deleted_at IS NULL AND r.responded_at IS NOT NULL)::integer AS reply_count,
    (SELECT count(*) FROM public.referrals r
      WHERE r.professional_id = p.user_id AND r.deleted_at IS NULL
        AND NOT (r.status = 'expired' AND r.pipeline_stage = 'withdrawn'))::integer AS request_count
  FROM public.profiles_professional p
  WHERE p.user_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false))
    AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = p.user_id AND u.status = 'suspended');

  CREATE TABLE IF NOT EXISTS public.referral_applied (
    referral_id uuid PRIMARY KEY REFERENCES public.referrals(id) ON DELETE CASCADE,
    requester_id uuid NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE public.referral_applied ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.referral_applied FROM PUBLIC, anon, authenticated;
  GRANT SELECT, INSERT ON public.referral_applied TO authenticated;
  GRANT ALL ON public.referral_applied TO service_role;
  DROP POLICY IF EXISTS referral_applied_insert ON public.referral_applied;
  CREATE POLICY referral_applied_insert ON public.referral_applied FOR INSERT TO authenticated
    WITH CHECK (requester_id = (SELECT auth.uid()) AND EXISTS (
      SELECT 1 FROM public.referrals r
       WHERE r.id = referral_id AND r.requester_id = (SELECT auth.uid()) AND r.status = 'application_submitted'));
  DROP POLICY IF EXISTS referral_applied_select ON public.referral_applied;
  CREATE POLICY referral_applied_select ON public.referral_applied FOR SELECT TO authenticated
    USING (public.is_admin() OR EXISTS (
      SELECT 1 FROM public.referrals r
       WHERE r.id = referral_id AND (SELECT auth.uid()) IN (r.requester_id, r.professional_id)));

  CREATE OR REPLACE FUNCTION public.app_blocked_between(p_a uuid, p_b uuid)
   RETURNS boolean
   LANGUAGE sql
   STABLE
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $f$
    SELECT EXISTS (SELECT 1 FROM public.blocked_users b
                    WHERE (b.blocker_id = p_a AND b.blocked_id = p_b) OR (b.blocker_id = p_b AND b.blocked_id = p_a));
  $f$;
  REVOKE ALL ON FUNCTION public.app_blocked_between(uuid, uuid) FROM PUBLIC, anon, authenticated;

  CREATE OR REPLACE FUNCTION public.my_block_list()
   RETURNS TABLE(user_id uuid, mine boolean, full_name text)
   LANGUAGE sql
   STABLE
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $f$
    SELECT b.blocked_id, true, u.full_name FROM public.blocked_users b LEFT JOIN public.users u ON u.id = b.blocked_id
     WHERE b.blocker_id = auth.uid()
    UNION ALL
    SELECT b.blocker_id, false, NULL::text FROM public.blocked_users b
     WHERE b.blocked_id = auth.uid();
  $f$;
  REVOKE ALL ON FUNCTION public.my_block_list() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.my_block_list() TO authenticated;

  CREATE OR REPLACE FUNCTION public.guard_blocked_contact()
   RETURNS trigger
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $f$
  DECLARE
    v_a uuid;
    v_b uuid;
  BEGIN
    IF TG_TABLE_NAME = 'referrals' THEN
      v_a := NEW.requester_id; v_b := NEW.professional_id;
    ELSIF TG_TABLE_NAME = 'conversations' THEN
      v_a := NEW.user_a_id; v_b := NEW.user_b_id;
    ELSE
      SELECT c.user_a_id, c.user_b_id INTO v_a, v_b FROM public.conversations c WHERE c.id = NEW.conversation_id;
    END IF;
    IF v_a IS NOT NULL AND v_b IS NOT NULL AND public.app_blocked_between(v_a, v_b) THEN
      RAISE EXCEPTION 'You cannot contact this person' USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END;
  $f$;
  REVOKE ALL ON FUNCTION public.guard_blocked_contact() FROM PUBLIC, anon, authenticated;
  DROP TRIGGER IF EXISTS trg_00_block_referrals ON public.referrals;
  CREATE TRIGGER trg_00_block_referrals BEFORE INSERT ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.guard_blocked_contact();
  DROP TRIGGER IF EXISTS trg_00_block_conversations ON public.conversations;
  CREATE TRIGGER trg_00_block_conversations BEFORE INSERT ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.guard_blocked_contact();
  DROP TRIGGER IF EXISTS trg_00_block_messages ON public.messages;
  CREATE TRIGGER trg_00_block_messages BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.guard_blocked_contact();

  DROP POLICY IF EXISTS reports_select_merged ON public.reports;
  CREATE POLICY reports_select_merged ON public.reports FOR SELECT
    USING (public.is_admin() OR reporter_id = (SELECT auth.uid()));

  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'professional_directory';
  v_out := v_out || CASE WHEN v_n = v_cols + 3 THEN 'ok   ' ELSE 'FAIL ' END || 'the list gained exactly three new fields; ';
  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_name IN ('professional_directory', 'referral_applied') AND grantee = 'anon';
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors cannot read the list or the applied stamps; ';
  SELECT count(*) INTO v_n FROM public.profiles_professional WHERE open_to_freshers;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody is marked open to freshers until they choose it; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.profiles_professional SET open_to_freshers = true WHERE user_id = v_pro;
  UPDATE public.profiles_professional SET open_to_freshers = true WHERE user_id <> v_pro;
  RESET ROLE;
  SELECT count(*) INTO v_n FROM public.profiles_professional WHERE open_to_freshers;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a referrer can switch it on for themselves and for nobody else; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  SELECT open_to_freshers INTO v_flag FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_flag IS TRUE THEN 'ok   ' ELSE 'FAIL ' END || 'other members see the open to freshers mark; ';

  SET LOCAL session_replication_role = replica;
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, created_at, updated_at, responded_at)
  VALUES (v_a, v_pro, 'Dry run role A', 'application_submitted', 'application_submitted', now() - interval '8 days', now(), now() - interval '7 days') RETURNING id INTO v_ref;
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, created_at, updated_at)
  VALUES (v_b, v_pro, 'Dry run role B', 'pending', 'requested', now(), now());
  INSERT INTO public.referrals (requester_id, professional_id, job_title, status, pipeline_stage, created_at, updated_at)
  VALUES (v_b, v_pro, 'Dry run role C', 'expired', 'withdrawn', now(), now());
  SET LOCAL session_replication_role = origin;
  SELECT reply_count, request_count INTO v_r, v_q FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_r = 1 AND v_q = 2 THEN 'ok   ' ELSE 'FAIL ' END || 'reply counts are real: 1 reply out of 2 requests, withdrawn ones left out; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.referral_applied (referral_id, requester_id) VALUES (v_ref, v_b);
    v_out := v_out || 'FAIL someone else could mark the request as applied; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   only the asker can mark their request as applied; ';
  END;
  SELECT count(*) INTO v_n FROM public.referral_applied;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.referral_applied (referral_id, requester_id) VALUES (v_ref, v_a);
    v_out := v_out || 'ok   the asker can mark it applied; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL asker could not mark applied (' || SQLERRM || '); ';
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.referral_applied WHERE referral_id = v_ref;
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the referrer can see that the candidate applied; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.referral_applied WHERE referral_id = v_ref;
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody else can see it; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.blocked_users (blocker_id, blocked_id) VALUES (v_a, v_pro);
  SELECT count(*) INTO v_n FROM public.my_block_list() WHERE user_id = v_pro AND mine;
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a member can block someone and sees them in their own block list; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.my_block_list() WHERE user_id = v_a AND NOT mine AND full_name IS NULL;
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the block hides both ways; ';
  BEGIN
    INSERT INTO public.referrals (requester_id, professional_id, job_title) VALUES (v_a, v_pro, 'Dry run blocked');
    v_out := v_out || 'FAIL a blocked pair could still send a request; ';
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || CASE WHEN SQLERRM = 'You cannot contact this person' THEN 'ok   ' ELSE 'FAIL (' || SQLERRM || ') ' END || 'a blocked pair cannot send a request; ';
  END;
  BEGIN
    INSERT INTO public.conversations (user_a_id, user_b_id) VALUES (v_pro, v_a);
    v_out := v_out || 'FAIL a blocked pair could still start a chat; ';
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || CASE WHEN SQLERRM = 'You cannot contact this person' THEN 'ok   ' ELSE 'FAIL (' || SQLERRM || ') ' END || 'a blocked pair cannot start a chat; ';
  END;
  SET LOCAL session_replication_role = replica;
  INSERT INTO public.conversations (user_a_id, user_b_id) VALUES (v_a, v_pro) RETURNING id INTO v_conv;
  SET LOCAL session_replication_role = origin;
  BEGIN
    INSERT INTO public.messages (conversation_id, sender_id, content) VALUES (v_conv, v_pro, 'dry run');
    v_out := v_out || 'FAIL a blocked pair could still send a message; ';
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || CASE WHEN SQLERRM = 'You cannot contact this person' THEN 'ok   ' ELSE 'FAIL (' || SQLERRM || ') ' END || 'a blocked pair cannot send a message; ';
  END;
  BEGIN
    INSERT INTO public.referrals (requester_id, professional_id, job_title) VALUES (v_b, v_pro, 'Dry run not blocked');
    v_out := v_out || 'ok   people who are not blocked can still send requests; ';
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || CASE WHEN SQLERRM = 'You cannot contact this person' THEN 'FAIL ' ELSE 'ok   (other rule: ' || SQLERRM || ') ' END || 'people who are not blocked are not stopped by the block rule; ';
  END;

  SET LOCAL session_replication_role = replica;
  INSERT INTO public.reports (reporter_id, target_id, reason) VALUES (v_a, v_pro, 'Dry run');
  SET LOCAL session_replication_role = origin;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.reports WHERE reason = 'Dry run';
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a reported person cannot see who reported them; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.reports WHERE reason = 'Dry run';
  RESET ROLE;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the reporter can see their own report; ';
  SET LOCAL session_replication_role = replica;
  UPDATE public.users SET status = 'suspended' WHERE id = v_pro;
  SET LOCAL session_replication_role = origin;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_n FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'an account you suspend is hidden from the referrer list; ';
  SET LOCAL session_replication_role = replica;
  UPDATE public.users SET status = 'active' WHERE id = v_pro;
  SET LOCAL session_replication_role = origin;
  SELECT count(*) INTO v_n FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'it shows again when you reactivate it; ';
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_n FROM public.profiles_professional;
  v_out := v_out || CASE WHEN v_n = v_profiles THEN 'ok   ' ELSE 'FAIL ' END || 'no profile was added or removed; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
