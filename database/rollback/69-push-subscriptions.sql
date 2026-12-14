-- Rollback for database/69-push-subscriptions.sql
-- Effect: the push toggle in Settings reports "Couldn't save this device";
-- in-app notifications are unaffected. Remove the push-on-notification
-- webhook in the Supabase dashboard first.
BEGIN;
DROP TABLE IF EXISTS public.push_subscriptions;
COMMIT;
