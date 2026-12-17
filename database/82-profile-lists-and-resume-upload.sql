BEGIN;

UPDATE public.profiles_job_seeker SET experience = (experience #>> '{}')::jsonb
 WHERE jsonb_typeof(experience) = 'string' AND left(btrim(experience #>> '{}'), 1) = '[';
UPDATE public.profiles_job_seeker SET education = (education #>> '{}')::jsonb
 WHERE jsonb_typeof(education) = 'string' AND left(btrim(education #>> '{}'), 1) = '[';
UPDATE public.profiles_job_seeker SET projects = (projects #>> '{}')::jsonb
 WHERE jsonb_typeof(projects) = 'string' AND left(btrim(projects #>> '{}'), 1) = '[';
UPDATE public.profiles_job_seeker SET languages = (languages #>> '{}')::jsonb
 WHERE jsonb_typeof(languages) = 'string' AND left(btrim(languages #>> '{}'), 1) = '[';
UPDATE public.profiles_job_seeker SET certifications = (certifications #>> '{}')::jsonb
 WHERE jsonb_typeof(certifications) = 'string' AND left(btrim(certifications #>> '{}'), 1) = '[';
UPDATE public.profiles_job_seeker SET achievements = (achievements #>> '{}')::jsonb
 WHERE jsonb_typeof(achievements) = 'string' AND left(btrim(achievements #>> '{}'), 1) = '[';

DROP POLICY IF EXISTS "Authenticated users can upload resumes" ON storage.objects;

COMMIT;
