-- Rollback for database/71-profile-languages.sql
-- Effect: professional and recruiter languages saved since 71 are lost; the
-- Languages card hides itself again on those profiles. Job seeker languages
-- (profiles_job_seeker) are not touched. Export the column first if any rows
-- hold languages you want to keep:
--   SELECT user_id, languages FROM profiles_professional WHERE languages <> '[]'::jsonb;
--   SELECT user_id, languages FROM profiles_recruiter WHERE languages <> '[]'::jsonb;
BEGIN;
ALTER TABLE public.profiles_professional DROP COLUMN IF EXISTS languages;
ALTER TABLE public.profiles_recruiter DROP COLUMN IF EXISTS languages;
COMMIT;
NOTIFY pgrst, 'reload schema';
