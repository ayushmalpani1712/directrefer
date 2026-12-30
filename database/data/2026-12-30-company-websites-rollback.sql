BEGIN;

UPDATE public.profiles_professional SET company_domain = NULL
 WHERE (company_name, company_domain) IN (
   ('Tata Consultancy Services (TCS)', 'tcs.com'),
   ('LTM', 'ltm.com'),
   ('iEnergizer', 'ienergizer.com'),
   ('OneCard, FPL Technologies Pvt. Ltd.', 'getonecard.app'));

COMMIT;
