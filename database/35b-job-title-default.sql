-- ============================================================================
-- 35b FIX — safe default for job_title  (audit C10, residual found by PC3)
-- ============================================================================
-- Run ONLY after 35-company-name-postcheck.sql PC3 has been pasted (it was:
-- job_title is NOT NULL with no default on profiles_professional and
-- profiles_recruiter — exactly the "second offender" PC3 exists to catch).
--
-- WHY: the ensure-row upserts (src/context/AppContext.tsx:391 and :398) send
-- only user_id, so once company_name had a default the 23502 would simply
-- move to job_title and the 400 would persist. Same reasoning as 35:
--   - repo schema declares job_title TEXT (nullable) on both tables
--     (v2-schema/schema.sql:163, 311) — live's NOT NULL is drift;
--   - the bootstrap legitimately has no job title to send; the profile
--     editor writes it later;
--   - '' is what the UI already treats as "no title" (profile fallbacks).
-- SET DEFAULT does not loosen the constraint: explicit NULL is still
-- rejected, no rows are rewritten, existing values untouched.
--
-- Idempotent + guarded: only touches columns currently NOT NULL; running
-- twice is a no-op.
-- ============================================================================

DO $$
DECLARE
  v_tbl text;
BEGIN
  FOR v_tbl IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('profiles_professional', 'profiles_recruiter')
      AND column_name  = 'job_title'
      AND is_nullable  = 'NO'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN job_title SET DEFAULT ''''', v_tbl);
    RAISE NOTICE 'job_title default set to '''' on public.%', v_tbl;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
