-- Career preferences persistence
-- The student Career Preferences card exposes "Career interests" and "Expected salary",
-- but they had no columns, so the values reset on every reload.
-- Run this in the Supabase SQL Editor.
--
-- The app probes for these columns (careerPrefsSupported in src/lib/db.ts) and keeps
-- working before this migration is applied.

ALTER TABLE profiles_job_seeker
  ADD COLUMN IF NOT EXISTS career_interests text[],
  ADD COLUMN IF NOT EXISTS expected_salary text;
