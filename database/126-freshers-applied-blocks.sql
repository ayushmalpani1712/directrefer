BEGIN;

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
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.blocked_users b
                  WHERE (b.blocker_id = p_a AND b.blocked_id = p_b) OR (b.blocker_id = p_b AND b.blocked_id = p_a));
$function$;
REVOKE ALL ON FUNCTION public.app_blocked_between(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.my_block_list()
 RETURNS TABLE(user_id uuid, mine boolean, full_name text)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT b.blocked_id, true, u.full_name FROM public.blocked_users b LEFT JOIN public.users u ON u.id = b.blocked_id
   WHERE b.blocker_id = auth.uid()
  UNION ALL
  SELECT b.blocker_id, false, NULL::text FROM public.blocked_users b
   WHERE b.blocked_id = auth.uid();
$function$;
REVOKE ALL ON FUNCTION public.my_block_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_block_list() TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_blocked_contact()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;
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

COMMIT;
