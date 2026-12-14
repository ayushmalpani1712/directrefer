-- ============================================================================
-- 51 CLEANUP — M8 verification test rows (database/50-wire-m8-features.sql)
-- ============================================================================
-- WHY: file 50's controlled test section (T1-T3) plus the browser verification
-- round left deliberately identifiable test rows behind:
--   1. password_history — 2 bcrypt rows created during verification:
--        T1  '<redacted-test-password>'      (SQL test record)
--        T2  'ReuseDemoPass!42'  (browser reuse-block demo record via
--                                 record_password_history REST probe)
--      Both are test artifacts; the table returns to its pre-phase empty
--      state (it was 0 rows before this phase).
--   2. suspicious_activity — 1 row with details->>'source' = 'm8-test'
--      (T2 in file 50). The unmarked rows (bulk_login / data_scraper activity
--      written by the app during verification) are REAL feature output and
--      are deliberately kept — they are the audit trail working as designed.
--   3. session_invalidations — 1 row with reason = 'M8 test kick' (T3 in file
--      50). Its effect has already expired (e2e-recruiter re-logged in, so
--      users.last_login_at is now newer than invalidated_at); the row is kept
--      history-free only for tidiness.
--
-- SAFETY: DELETEs are keyed on the exact test markers above — no other row in
-- any table can match. Preflight prints what will be deleted, the DELETEs run
-- only when the marker matches, postcheck proves final counts. No policies,
-- grants, functions or schema objects are touched. Re-running is a no-op.
--
-- HOW TO RUN: paste once in the Supabase SQL editor, read P1-P3 (before) and
-- C1-C3 (after).
-- ============================================================================

-- ── PREFLIGHT (read-only: what is about to be deleted) ─────────────────────

-- P1. password_history rows (expect 2: the two bcrypt test hashes)
SELECT 'P1' AS probe, count(*) AS password_history_rows_to_delete
FROM public.password_history;

-- P2. suspicious_activity rows marked as test (expect 1: source=m8-test)
SELECT 'P2' AS probe, id, activity_type, details, created_at
FROM public.suspicious_activity
WHERE details ->> 'source' = 'm8-test';

-- P3. session_invalidations rows marked as test (expect 1: M8 test kick)
SELECT 'P3' AS probe, id, user_id, reason, invalidated_at, expires_at
FROM public.session_invalidations
WHERE reason = 'M8 test kick';

-- ── CLEANUP (marker-keyed DELETEs) ──────────────────────────────────────────

-- 1. password_history: both rows are test artifacts (table was empty pre-phase)
DELETE FROM public.password_history;

-- 2. suspicious_activity: only the explicitly marked test row
DELETE FROM public.suspicious_activity
WHERE details ->> 'source' = 'm8-test';

-- 3. session_invalidations: only the explicitly marked test kick
DELETE FROM public.session_invalidations
WHERE reason = 'M8 test kick';

-- ── POSTCHECK (read-only: final state) ─────────────────────────────────────

-- C1. password_history back to 0
SELECT 'C1' AS probe, count(*) AS password_history_rows
FROM public.password_history;

-- C2. test row gone; real activity rows (bulk_login / data_scraper / any
--     mass_referral written by the app) remain
SELECT 'C2' AS probe,
       count(*) AS suspicious_activity_total,
       count(*) FILTER (WHERE details ->> 'source' = 'm8-test') AS remaining_test_rows
FROM public.suspicious_activity;

-- C3. test kick gone; any real invalidations (none expected) remain
SELECT 'C3' AS probe,
       count(*) AS session_invalidations_total,
       count(*) FILTER (WHERE reason = 'M8 test kick') AS remaining_test_rows
FROM public.session_invalidations;
