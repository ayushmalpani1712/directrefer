-- Rollback for migration 94. Run the migration 95 rollback first if 95 was applied,
-- and deploy an app version that does not read professional_directory.

BEGIN;

DROP VIEW IF EXISTS public.professional_directory;
DROP FUNCTION IF EXISTS public.seeker_resume_paths(uuid[]);
DROP FUNCTION IF EXISTS public.app_seeker_link(uuid);
DROP FUNCTION IF EXISTS public.app_pro_link(uuid, boolean);

COMMIT;
