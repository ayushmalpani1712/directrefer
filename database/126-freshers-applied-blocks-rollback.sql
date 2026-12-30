BEGIN;

DROP POLICY IF EXISTS reports_select_merged ON public.reports;
CREATE POLICY reports_select_merged ON public.reports FOR SELECT
  USING (public.is_admin() OR reporter_id = (SELECT auth.uid()) OR target_id = (SELECT auth.uid()));

DROP TRIGGER IF EXISTS trg_00_block_referrals ON public.referrals;
DROP TRIGGER IF EXISTS trg_00_block_conversations ON public.conversations;
DROP TRIGGER IF EXISTS trg_00_block_messages ON public.messages;
DROP FUNCTION IF EXISTS public.guard_blocked_contact();
DROP FUNCTION IF EXISTS public.my_block_list();
DROP FUNCTION IF EXISTS public.app_blocked_between(uuid, uuid);

DROP TABLE IF EXISTS public.referral_applied;

DROP VIEW public.professional_directory;
CREATE VIEW public.professional_directory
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
REVOKE ALL ON public.professional_directory FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.professional_directory TO authenticated, service_role;

ALTER TABLE public.profiles_professional DROP COLUMN IF EXISTS open_to_freshers;

COMMIT;
