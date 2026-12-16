-- Rollback for 72-professional-anon-columns.sql: restores anon's previous
-- privileges on profiles_professional (ALL, table-wide). This re-opens
-- signed-out reads of every column, including work_email.

BEGIN;
GRANT ALL ON public.profiles_professional TO anon;
COMMIT;

NOTIFY pgrst, 'reload schema';
