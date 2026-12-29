BEGIN;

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

COMMIT;
