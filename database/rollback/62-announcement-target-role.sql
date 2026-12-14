-- Rollback for database/62-announcement-target-role.sql
-- Effect: targeted announcements become visible to everyone again; the app
-- detects the missing column and disables role targeting in the admin form.
BEGIN;
ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_target_role_check;
ALTER TABLE public.announcements DROP COLUMN IF EXISTS target_role;
COMMIT;
