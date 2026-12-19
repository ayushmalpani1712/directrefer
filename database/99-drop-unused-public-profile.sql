-- Migration 99: remove users.public_profile.
-- The column is true for every user, has no default other than true, and no
-- app code, function, policy or trigger reads or writes it. Its only dependent
-- is the admin_users view, which is rebuilt here with the same columns minus
-- this one, the same options and the same grants.
-- Rollback: 99-drop-unused-public-profile-rollback.sql

BEGIN;

DROP VIEW public.admin_users;

ALTER TABLE public.users DROP COLUMN public_profile;

CREATE VIEW public.admin_users WITH (security_invoker = false) AS
  SELECT id, full_name, email, mobile, role, avatar_url, city, state, country, linkedin, status, verified, created_at, updated_at, search_vector, email_verified, is_demo, last_login_at, work_email, work_email_verified, work_verification_method, professional_verified, recruiter_verified, active_workspace, id_card_url, id_card_submitted_at, slug, referred_by, invite_code_used, referral_priority, successful_invites, activity_status, notification_preferences, banner_gradient, banner_theme, terms_accepted_at, privacy_accepted_at, marketing_consent, data_retention_until, deleted_at, consent_version, terms_version, privacy_version
  FROM public.users
  WHERE public.is_admin();

REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT ALL ON public.admin_users TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
