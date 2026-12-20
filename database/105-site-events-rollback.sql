BEGIN;

SELECT cron.unschedule('directrefer-daily-site-events');
DROP FUNCTION IF EXISTS public.admin_site_stats(integer);
DROP FUNCTION IF EXISTS public.track_site_event(uuid, text, text, text, text, integer, text);
DROP TABLE IF EXISTS public.site_events;

COMMIT;
