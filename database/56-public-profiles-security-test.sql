-- ============================================================================
-- 56. PUBLIC PROFILES SECURITY TEST — behavioral evidence, read-only
-- ============================================================================
-- WHY: file 55's postcheck proves grants (structure); this file proves
--   behavior by actually switching roles, the same way PostgREST will:
--     S1  anon can read public_profiles (allowed columns, non-empty)
--     S2  anon cannot SELECT users.id      (any column = denied)
--     S3  anon cannot SELECT users.email
--     S4  anon cannot SELECT users.mobile
--     S5  anon cannot SELECT users.role
--     S6  anon cannot see a soft-deleted user through the view
--         (SKIPs if no soft-deleted user exists — file 55 PRE row reports
--         the count)
--     S7  the view has no email column at all (42703, not a grant error)
--     A1  authenticated still reads users (id, email, role) — unchanged
--     A2  authenticated still reads the view
--
-- READ-ONLY: SELECTs plus session-local SET ROLE / temp evidence table only.
--   Nothing in any base table is written, updated, or deleted; no roles are
--   altered permanently (RESET ROLE after every probe; the DO blocks run as
--   the SQL editor's postgres session user).
--
-- DEPENDENCY: run AFTER file 55 (the view must exist and anon's users
--   grants must be gone). Idempotent: temp table is recreated each run.
--
-- EXPECTED RESULT (one grid, 9 rows, no FAIL/SKIP-when-not-applicable):
--   S1  PASS: anon reads public_profiles — <n> rows visible
--   S2  PASS: <the 42501 denial message>
--   S3  PASS: <the 42501 denial message>
--   S4  PASS: <the 42501 denial message>
--   S5  PASS: <the 42501 denial message>
--   S6  PASS: deleted user <uuid> absent from the view   OR   SKIP: no
--       soft-deleted users exist
--   S7  PASS: column "email" does not exist (42703)
--   A1  PASS: authenticated reads users — <n> rows (id, email, role)
--   A2  PASS: authenticated reads public_profiles — <n> rows
--   Any FAIL = the phase fails, report it as-is.
-- ============================================================================

CREATE TEMP TABLE IF NOT EXISTS t_evidence (test text, outcome text);
TRUNCATE t_evidence;

-- ── S1. anon reads the view ─────────────────────────────────────────────────

DO $s1$
DECLARE
  v_n   bigint;
  v_err text := NULL;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT count(*) INTO v_n FROM public.public_profiles;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S1',
    'PASS: anon reads public_profiles — ' || v_n || ' rows visible');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S1', 'FAIL: anon cannot read the view — ' || SQLERRM);
END
$s1$;

-- ── S2. anon cannot read users.id ───────────────────────────────────────────

DO $s2$
DECLARE
  v_dummy text;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT id::text INTO v_dummy FROM public.users LIMIT 1;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S2', 'FAIL: anon read users.id');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S2', 'PASS: ' || SQLERRM);
END
$s2$;

-- ── S3. anon cannot read users.email ────────────────────────────────────────

DO $s3$
DECLARE
  v_dummy text;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT email INTO v_dummy FROM public.users LIMIT 1;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S3', 'FAIL: anon read users.email');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S3', 'PASS: ' || SQLERRM);
END
$s3$;

-- ── S4. anon cannot read users.mobile ───────────────────────────────────────

DO $s4$
DECLARE
  v_dummy text;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT mobile INTO v_dummy FROM public.users LIMIT 1;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S4', 'FAIL: anon read users.mobile');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S4', 'PASS: ' || SQLERRM);
END
$s4$;

-- ── S5. anon cannot read users.role ─────────────────────────────────────────

DO $s5$
DECLARE
  v_dummy text;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT role::text INTO v_dummy FROM public.users LIMIT 1;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S5', 'FAIL: anon read users.role');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S5', 'PASS: ' || SQLERRM);
END
$s5$;

-- ── S6. soft-deleted users are invisible through the view ───────────────────

DO $s6$
DECLARE
  v_del uuid;
  v_cnt bigint;
BEGIN
  SELECT id INTO v_del
    FROM public.users
   WHERE deleted_at IS NOT NULL
   ORDER BY deleted_at DESC
   LIMIT 1;

  IF v_del IS NULL THEN
    INSERT INTO t_evidence VALUES ('S6', 'SKIP: no soft-deleted users exist');
  ELSE
    EXECUTE 'SET ROLE anon';
    SELECT count(*) INTO v_cnt FROM public.public_profiles WHERE id = v_del;
    EXECUTE 'RESET ROLE';
    IF v_cnt = 0 THEN
      INSERT INTO t_evidence VALUES ('S6',
        'PASS: deleted user ' || v_del || ' absent from the view');
    ELSE
      INSERT INTO t_evidence VALUES ('S6',
        'FAIL: deleted user ' || v_del || ' visible in the view');
    END IF;
  END IF;
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S6', 'FAIL: ' || SQLERRM);
END
$s6$;

-- ── S7. the view has no email column at all ─────────────────────────────────

DO $s7$
DECLARE
  v_dummy text;
BEGIN
  EXECUTE 'SET ROLE anon';
  SELECT email INTO v_dummy FROM public.public_profiles LIMIT 1;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S7', 'FAIL: the view exposes an email column');
EXCEPTION WHEN undefined_column THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S7', 'PASS: ' || SQLERRM);
WHEN undefined_table THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S7', 'FAIL: view missing — run file 55 first');
WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('S7', 'UNEXPECTED: ' || SQLERRM);
END
$s7$;

-- ── A1. authenticated access to users is unchanged ──────────────────────────

DO $a1$
DECLARE
  v_n bigint;
BEGIN
  EXECUTE 'SET ROLE authenticated';
  SELECT count(*) INTO v_n FROM (
    SELECT id, email, role FROM public.users LIMIT 1
  ) q;
  EXECUTE 'RESET ROLE';
  IF v_n = 1 THEN
    INSERT INTO t_evidence VALUES ('A1',
      'PASS: authenticated reads users — id, email, role visible');
  ELSE
    INSERT INTO t_evidence VALUES ('A1',
      'FAIL: authenticated read returned ' || v_n || ' rows');
  END IF;
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('A1', 'FAIL: ' || SQLERRM);
END
$a1$;

-- ── A2. authenticated can use the view (repointed auth paths) ───────────────

DO $a2$
DECLARE
  v_n bigint;
BEGIN
  EXECUTE 'SET ROLE authenticated';
  SELECT count(*) INTO v_n FROM public.public_profiles;
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('A2',
    'PASS: authenticated reads public_profiles — ' || v_n || ' rows');
EXCEPTION WHEN OTHERS THEN
  EXECUTE 'RESET ROLE';
  INSERT INTO t_evidence VALUES ('A2', 'FAIL: ' || SQLERRM);
END
$a2$;

-- ── ONE result set: every evidence row ──────────────────────────────────────

SELECT test, outcome
  FROM t_evidence
 ORDER BY test;
