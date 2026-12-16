-- Rollback for 73-professional-public-view.sql. Run 74's rollback first if
-- 74 was applied, or signed-out pages lose professional data.
DROP VIEW IF EXISTS public.professional_public_profiles;
NOTIFY pgrst, 'reload schema';
