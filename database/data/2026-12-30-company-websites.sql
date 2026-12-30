BEGIN;

UPDATE public.profiles_professional SET company_domain = 'tcs.com'
 WHERE company_name = 'Tata Consultancy Services (TCS)' AND company_domain IS NULL AND deleted_at IS NULL;
UPDATE public.profiles_professional SET company_domain = 'ltm.com'
 WHERE company_name = 'LTM' AND company_domain IS NULL AND deleted_at IS NULL;
UPDATE public.profiles_professional SET company_domain = 'ienergizer.com'
 WHERE company_name = 'iEnergizer' AND company_domain IS NULL AND deleted_at IS NULL;
UPDATE public.profiles_professional SET company_domain = 'getonecard.app'
 WHERE company_name = 'OneCard, FPL Technologies Pvt. Ltd.' AND company_domain IS NULL AND deleted_at IS NULL;

COMMIT;
