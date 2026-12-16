-- Rollback for 77. Run 78's rollback first if 78 was applied.
DROP VIEW IF EXISTS public.admin_job_seekers;
DROP VIEW IF EXISTS public.admin_users;
DROP FUNCTION IF EXISTS public.company_find_user_by_email(uuid, text);
DROP FUNCTION IF EXISTS public.my_private_profile();
DROP FUNCTION IF EXISTS public.get_contact_details(uuid[]);
NOTIFY pgrst, 'reload schema';
