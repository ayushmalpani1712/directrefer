BEGIN;

DROP POLICY IF EXISTS applications_select_recruiter ON public.applications;

CREATE POLICY applications_select_recruiter ON public.applications
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.jobs j
       WHERE j.id = applications.job_id
         AND j.recruiter_id = (SELECT auth.uid())
    )
    OR public.is_admin()
  );

COMMIT;
