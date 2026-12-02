-- ============================================================================
-- 35 FIX — safe default for company_name  (audit C10)
-- ============================================================================
-- Run ONLY after 35-company-name-preflight.sql has been pasted and reviewed.
-- Idempotent + guarded: the DO block only touches company_name where the
-- column is currently NOT NULL, and SET DEFAULT is itself idempotent. Running
-- it twice is a no-op. Nothing is dropped, no constraint is loosened, no rows
-- are rewritten (existing values untouched; NOT NULL still rejects an
-- explicit NULL after this).
--
-- WHY THE COLUMN AND NOT THE CLIENT (decision + justification):
--   1. The failing statement is an "ensure the row exists" bootstrap upsert
--      (AppContext 391/398). It legitimately has no company name to send —
--      the value is first written later by the profile editor. Forcing a
--      fabricated value into the client would persist invented data.
--   2. There are multiple independent writers of these tables (AppContext
--      bootstrap, db.ts updateProfile paths, onboarding). A client-side
--      patch has to be repeated at every current and future call site; the
--      column default covers all of them in one statement.
--   3. Live's NOT NULL is drift from repo schema (company_name TEXT, nullable).
--      SET DEFAULT '' reconciles it without loosening the live constraint —
--      explicit NULL is still rejected, so no integrity rule is removed.
--   4. '' is exactly what the UI already treats as "no company"
--      (AppContext fallback `company: ''`), so stored state stays honest.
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
      AND column_name  = 'company_name'
      AND is_nullable  = 'NO'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN company_name SET DEFAULT ''''', v_tbl);
    RAISE NOTICE 'company_name default set to '''' on public.%', v_tbl;
  END LOOP;
END $$;

-- refresh PostgREST schema cache (publication-quality upserts after this)
NOTIFY pgrst, 'reload schema';
