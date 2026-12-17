BEGIN;
ALTER TABLE public.profiles_professional DROP CONSTRAINT IF EXISTS profiles_professional_experience_shape;
ALTER TABLE public.profiles_professional DROP COLUMN IF EXISTS experience;
COMMIT;
NOTIFY pgrst, 'reload schema';
