BEGIN;

DROP POLICY IF EXISTS js_update_admin ON public.profiles_job_seeker;
DROP POLICY IF EXISTS pro_update_admin ON public.profiles_professional;

COMMIT;
