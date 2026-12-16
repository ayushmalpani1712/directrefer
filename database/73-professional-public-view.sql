-- ============================================================================
-- 73. professional_public_profiles: what signed-out visitors may see
-- ============================================================================
-- Additive only. Creates a read-only view over profiles_professional with the
-- 15 public columns (same list as 72 and src/lib/publicColumns.ts), where
-- company_name is NULL when the professional chose hide_company.
--
-- Column grants cannot depend on a row's value, so 72 still lets anon read
-- company_name for professionals who hid it. The view does the masking; 74
-- then removes anon's direct read on the table.
--
-- Runs as the view owner (like public_profiles), so it is independent of the
-- table's RLS and grants. It returns the same rows anon can read today
-- (the table's anon SELECT policy is user_id IS NOT NULL).
--
-- Ship order: 73 (this) -> deploy frontend that reads the view when signed
-- out -> 74. Rollback: 73-professional-public-view-rollback.sql
-- ============================================================================

BEGIN;

CREATE OR REPLACE VIEW public.professional_public_profiles
WITH (security_invoker = false) AS
SELECT
  p.user_id,
  CASE WHEN p.hide_company IS TRUE THEN NULL ELSE p.company_name END AS company_name,
  p.hide_company,
  p.job_title,
  p.bio,
  p.skills,
  p.years_experience,
  p.open_for_referrals,
  p.open_positions,
  p.rating,
  p.avg_reply_hours,
  p.referral_capacity,
  p.referrals_used,
  p.github_url,
  p.college
FROM public.profiles_professional p
WHERE p.user_id IS NOT NULL;

REVOKE ALL ON public.professional_public_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.professional_public_profiles TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT grantee, string_agg(privilege_type, ',') AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'professional_public_profiles' AND grantee IN ('anon', 'authenticated')
GROUP BY grantee;
