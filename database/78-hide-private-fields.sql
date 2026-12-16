-- ============================================================================
-- 78. Signed-in users stop reading other people's private fields directly
-- ============================================================================
-- Run only after 77 is applied and the frontend that uses get_contact_details,
-- my_private_profile, company_find_user_by_email and the admin views is live.
--
-- users:               email, mobile, work_email, id_card_url
-- profiles_job_seeker: screening_score, quality_tier, resume_text, screening_status
--
-- Revoking the table-wide SELECT also revokes every per-column SELECT, so the
-- GRANT that follows lists every other column, exactly as they exist on
-- 2026-12-17. A column added later must be granted explicitly to be readable.
-- Row rules, INSERT/UPDATE/DELETE privileges, anon and service_role are
-- untouched; admins read full rows through admin_users / admin_job_seekers.
-- Rollback: 78-hide-private-fields-rollback.sql
-- ============================================================================

BEGIN;

REVOKE SELECT ON public.users FROM authenticated;
GRANT SELECT (id, full_name, role, avatar_url, city, state, country, linkedin, status, verified, created_at, updated_at, search_vector, email_verified, is_demo, last_login_at, work_email_verified, work_verification_method, professional_verified, recruiter_verified, active_workspace, id_card_submitted_at, slug, referred_by, invite_code_used, referral_priority, successful_invites, public_profile, activity_status, notification_preferences, banner_gradient, banner_theme, terms_accepted_at, privacy_accepted_at, marketing_consent, data_retention_until, deleted_at, consent_version, terms_version, privacy_version) ON public.users TO authenticated;

REVOKE SELECT ON public.profiles_job_seeker FROM authenticated;
GRANT SELECT (user_id, resume_url, resume_name, resume_size_bytes, resume_uploaded_at, qualification, college, graduation_year, preferred_role, preferred_location, skills, experience_years, portfolio_url, github_url, headline, is_open_to_work, certifications, achievements, projects, preferred_companies, website, cover_url, experience, education, languages, banner_style, avatar_color, profile_completeness, deleted_at, updated_at, preferred_track, notice_period, work_preference, why_me, bio, career_interests, expected_salary) ON public.profiles_job_seeker TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT table_name, column_name
FROM information_schema.columns c
WHERE table_schema = 'public'
  AND ((table_name = 'users' AND column_name IN ('email', 'mobile', 'work_email', 'id_card_url'))
    OR (table_name = 'profiles_job_seeker' AND column_name IN ('screening_score', 'quality_tier', 'resume_text', 'screening_status')))
  AND has_column_privilege('authenticated', format('public.%I', table_name), column_name, 'SELECT');
