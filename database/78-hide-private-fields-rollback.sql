-- Rollback for 78: signed-in users can read every column of both tables again.
GRANT SELECT ON public.users TO authenticated;
GRANT SELECT ON public.profiles_job_seeker TO authenticated;
NOTIFY pgrst, 'reload schema';
