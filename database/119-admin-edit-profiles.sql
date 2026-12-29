BEGIN;

DROP POLICY IF EXISTS js_update_admin ON public.profiles_job_seeker;
CREATE POLICY js_update_admin ON public.profiles_job_seeker
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS pro_update_admin ON public.profiles_professional;
CREATE POLICY pro_update_admin ON public.profiles_professional
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

COMMIT;
