-- ============================================================================
-- 71 PROFILE LANGUAGES: a languages list for professionals and recruiters
-- ============================================================================
-- WHY: job seekers already store languages (profiles_job_seeker.languages).
-- Professionals and recruiters get the same list, shown in a Languages card
-- on their own profile and filled by Smart fill. Values are strings such as
-- "English — Professional". The app hides the card until this column exists.
-- SAFETY: adds one NOT NULL JSONB column with default '[]' to each table.
-- No data is changed or removed. Existing row-level security already limits
-- writes to the row's owner. No new grants to anon.
-- PREFLIGHT: database/71-profile-languages-preflight.sql
-- APPLY: staging first, after a backup. Not on production without owner approval.
-- ROLLBACK: database/rollback/71-profile-languages.sql
-- ============================================================================

BEGIN;

ALTER TABLE public.profiles_professional
  ADD COLUMN IF NOT EXISTS languages jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.profiles_recruiter
  ADD COLUMN IF NOT EXISTS languages jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- VERIFY (postcheck):
--   SELECT table_name, column_name, data_type, column_default
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND column_name = 'languages'
--     AND table_name IN ('profiles_professional', 'profiles_recruiter');
--   Expect 2 rows, jsonb, default '[]'::jsonb.
-- Then, signed in as a test professional and a test recruiter, the Languages
-- card appears on /professional/profile and /recruiter/profile, and saving it
-- keeps the list after a reload.
