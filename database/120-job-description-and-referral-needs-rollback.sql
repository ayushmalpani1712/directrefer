BEGIN;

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
  btrim(COALESCE(p.company_name, ''::text)) <> ''::text AND btrim(COALESCE(p.job_title, ''::text)) <> ''::text AS listed
FROM public.profiles_professional p
WHERE p.user_id IS NOT NULL
  AND auth.uid() IS NOT NULL
  AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));
REVOKE ALL ON public.professional_directory FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.professional_directory TO authenticated, service_role;

ALTER TABLE public.profiles_professional DROP CONSTRAINT IF EXISTS profiles_professional_referral_needs_check;
ALTER TABLE public.profiles_professional DROP COLUMN IF EXISTS referral_needs;
ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_job_description_check;
ALTER TABLE public.referrals DROP COLUMN IF EXISTS job_description;

COMMIT;
