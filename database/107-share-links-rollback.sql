BEGIN;

DROP FUNCTION IF EXISTS public.my_share_links();
DROP FUNCTION IF EXISTS public.record_share_click(text);
DROP FUNCTION IF EXISTS public.create_share_link(text, text, text);
DROP TABLE IF EXISTS public.share_links;

COMMIT;
