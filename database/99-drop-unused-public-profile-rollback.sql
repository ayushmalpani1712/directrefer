-- Rollback for migration 99: put users.public_profile back (true for everyone,
-- which is what every row held) and rebuild admin_users with it.

BEGIN;

DROP VIEW public.admin_users;

ALTER TABLE public.users ADD COLUMN public_profile boolean DEFAULT true;
GRANT SELECT (public_profile), INSERT (public_profile), UPDATE (public_profile) ON public.users TO authenticated;

CREATE VIEW public.admin_users WITH (security_invoker = false) AS
  SELECT id, full_name, email, mobile, role, avatar_url, city, state, country, linkedin, status, verified, created_at, updated_at, search_vector, email_verified, is_demo, last_login_at, work_email, work_email_verified, work_verification_method, professional_verified, recruiter_verified, active_workspace, id_card_url, id_card_submitted_at, slug, referred_by, invite_code_used, referral_priority, successful_invites, public_profile, activity_status, notification_preferences, banner_gradient, banner_theme, terms_accepted_at, privacy_accepted_at, marketing_consent, data_retention_until, deleted_at, consent_version, terms_version, privacy_version
  FROM public.users
  WHERE public.is_admin();

REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT ALL ON public.admin_users TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
