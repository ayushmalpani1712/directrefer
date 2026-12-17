-- Migration 90: work experience for professionals. APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18-before-90).
-- Adds profiles_professional.experience, a list of
-- {title, org, period, desc} entries shown and edited on /professional/profile
-- and shown to signed-in viewers of the public profile. Signed-out visitors do
-- not see it (the public view is unchanged). Existing row-level security keeps
-- writes to the row's owner. No data is changed or removed.
-- Limits: at most 30 entries and 20,000 bytes per profile.
-- Rollback: database/90-professional-experience-rollback.sql

BEGIN;

ALTER TABLE public.profiles_professional
  ADD COLUMN IF NOT EXISTS experience jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.profiles_professional
  DROP CONSTRAINT IF EXISTS profiles_professional_experience_shape;
ALTER TABLE public.profiles_professional
  ADD CONSTRAINT profiles_professional_experience_shape CHECK (
    jsonb_typeof(experience) = 'array'
    AND jsonb_array_length(experience) <= 30
    AND octet_length(experience::text) <= 20000
  );

COMMIT;

NOTIFY pgrst, 'reload schema';
