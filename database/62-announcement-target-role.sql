-- ============================================================================
-- 62 ANNOUNCEMENT TARGETING — store which role an announcement is for
-- ============================================================================
-- WHY: Admin > Settings > Announcements lets an admin pick "Job seekers only",
-- "Professionals only" or "Recruiters only", but the announcements table has
-- no column for it, so every announcement went to everyone.
-- CLIENT: src/lib/db.ts createAnnouncement writes target_role when this column
-- exists (announcementTargetSupported) and refuses a targeted announcement
-- when it does not, so nothing is ever broadcast by mistake.
-- SAFETY: additive only. Existing rows default to 'all' (current behaviour).
-- APPLY: staging first. Do not apply to production without owner approval.
-- ROLLBACK: database/rollback/62-announcement-target-role.sql
-- ============================================================================

BEGIN;

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS target_role text NOT NULL DEFAULT 'all';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'announcements_target_role_check'
  ) THEN
    ALTER TABLE public.announcements
      ADD CONSTRAINT announcements_target_role_check
      CHECK (target_role IN ('all', 'student', 'professional', 'recruiter'));
  END IF;
END $$;

COMMIT;

-- VERIFY (expect one row: target_role | text | 'all'::text):
-- SELECT column_name, data_type, column_default
--   FROM information_schema.columns
--  WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'target_role';
