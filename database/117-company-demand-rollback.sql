BEGIN;
DROP FUNCTION IF EXISTS public.admin_company_demand();
DROP FUNCTION IF EXISTS public.request_company_referrer(text);
DROP TABLE IF EXISTS public.company_demand;
COMMIT;
