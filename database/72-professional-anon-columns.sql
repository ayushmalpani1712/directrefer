-- ============================================================================
-- 72. anon: column-limited SELECT on profiles_professional
-- ============================================================================
-- Same shape as 30-anon-profiles-fix.sql (recruiter / job seeker tables).
--
-- Before: anon holds ALL privileges on profiles_professional (table-wide
-- SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) and the
-- SELECT policy "Professional profiles publicly readable_scoped" applies to
-- every role, so a signed-out request with the public key can read every
-- column, including work_email and languages.
--
-- After: anon can SELECT only the 15 columns signed-out pages read:
--   /professionals/:id  (ProfessionalPublic, via PROFESSIONAL_PUBLIC_COLUMNS)
--   /referral-jobs      (ReferralJobs: user_id, job_title, company_name,
--                        skills, open_for_referrals, college)
--   get_referrer_count  (invoker function: user_id, company_name)
-- and has no write privileges (RLS already blocked anon writes; this removes
-- the grants underneath). authenticated and service_role are untouched.
--
-- Ship order: deploy the frontend that selects explicit columns first
-- (select('*') is rejected once column grants apply), then run this file.
-- Rollback: 72-professional-anon-columns-rollback.sql
-- ============================================================================

BEGIN;

REVOKE ALL ON public.profiles_professional FROM anon;

GRANT SELECT (user_id, company_name, hide_company, job_title, bio, skills, years_experience, open_for_referrals, open_positions, rating, avg_reply_hours, referral_capacity, referrals_used, github_url, college) ON public.profiles_professional TO anon;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT 'table-wide' AS scope, string_agg(privilege_type, ',' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'profiles_professional' AND grantee = 'anon'
UNION ALL
SELECT 'column ' || column_name, string_agg(privilege_type, ',' ORDER BY privilege_type)
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'profiles_professional' AND grantee = 'anon'
GROUP BY column_name;
