-- ============================================================================
-- 31. delete_my_account — READ-ONLY PREFLIGHT (run BEFORE 31-delete-account-rpc.sql)
-- ============================================================================
-- Pure SELECTs: no DDL, no DML, no locks beyond catalog reads. Safe against
-- production. Run as one script in the SQL editor.
--
-- Run order: SNAPSHOT -> this file -> 31-delete-account-rpc.sql -> 31-delete-account-postcheck.sql
--
-- What each result means:
--   P1  function already exists? (expected: 0 rows on first run; >0 rows means
--       the RPC was installed before — CREATE OR REPLACE will update it)
--   P2  THE GATE. Every incoming foreign key on public.users, classified.
--       EXPECT: zero rows with coverage LIKE 'UNCOVERED%'.
--       Any UNCOVERED row = the RPC would RAISE and roll back (deletion
--       impossible) — send me the result and I add the pair to both files
--       before you run the RPC.
--   P3  incoming FKs on auth.users (informational: job_alerts.user_id etc.
--       — ON DELETE CASCADE there means the auth delete also cleans them;
--       the RPC still deletes job_alerts explicitly for a row count)
--   P4  every (table, column) pair the RPC will touch — existence matrix.
--       EXPECT: 'PASS' for live tables, 'expected-missing (migration-36)'
--       for the C2 tables, ZERO rows in state 'FAIL'. A FAIL row must be
--       fixed before running the RPC (the RPC would RAISE on it, safely).
--       is_nullable matters for mode='nullify': a NOT NULL column cannot be
--       nulled (23502 mid-transaction -> safe rollback) — decide delete vs.
--       schema change first if any nullify row shows NO.
--   P5  public.users -> auth.users FK delete action (informs step order;
--       the RPC deletes public.users first, then auth.users, so any value
--       here is safe)
--   P6  FORCE ROW LEVEL SECURITY on public.users (expected: false, false —
--       SECURITY DEFINER owner bypasses RLS unless FORCE is on; if forced=true
--       the delete would silently affect 0 rows and the postcheck/functional
--       test would catch it)
--   P7  auth.uid() exists + the three roles exist (expected: all true)
--   P8  current EXECUTE grants on any pre-existing delete_my_account
--       (expected: 0 rows on first run)
--   P9  rules on public tables/views (pg_rules, excluding view _RETURN rules).
--       A DO INSTEAD NOTHING rule silently swallows the RPC's UPDATE or DELETE
--       on that table (0 rows, no error). EXPECT: zero rows. A hit on
--       state_history (state_history_no_update) means its changed_by nullify
--       becomes a no-op and step 7 would fail with 23503 for any account
--       referenced there — resolve BEFORE running the RPC.
--   P9  rules on public tables/views (pg_rules, excluding view _RETURN rules).
--       A DO INSTEAD NOTHING rule silently swallows the RPC's UPDATE or DELETE
--       on that table (0 rows, no error). EXPECT: zero rows. A hit on
--       state_history (state_history_no_update) means its changed_by nullify
--       becomes a no-op and step 7 would fail with 23503 for any account
--       referenced there — resolve BEFORE running the RPC.
-- ============================================================================

-- P1. function already installed?
SELECT 'P1' AS probe, p.proname,
       pg_get_function_result(p.oid)  AS result_type,
       pg_get_function_arguments(p.oid) AS args,
       l.rolname AS owner,
       p.prosecdef AS is_security_definer
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  JOIN pg_roles l     ON l.oid = p.proowner
 WHERE n.nspname = 'public'
   AND p.proname = 'delete_my_account';

-- P2. incoming FK graph on public.users + coverage classification (THE GATE)
WITH pairs AS (
  SELECT * FROM (VALUES
    ('notifications','user_id','delete'),
    ('bookmarks','user_id','delete'),
    ('reports','reporter_id','delete'),
    ('admin_logs','admin_id','delete'),
    ('profiles_job_seeker','user_id','delete'),
    ('profiles_professional','user_id','delete'),
    ('profiles_recruiter','user_id','delete'),
    ('applications','candidate_id','delete'),
    ('profile_drafts','user_id','delete'),
    ('trust_scores','user_id','delete'),
    ('profile_skills','profile_id','delete'),
    ('verification_requests','user_id','delete'),
    ('screening_attempts','candidate_id','delete'),
    ('matches','candidate_id','delete'),
    ('profile_history','user_id','delete'),
    ('trust_score_adjustments','user_id','delete'),
    ('notification_preferences','user_id','delete'),
    ('professional_capacities','user_id','delete'),
    ('error_logs','user_id','delete'),
    ('job_alerts','user_id','delete'),
    ('company_members','user_id','delete'),
    ('screening_references','candidate_id','delete'),
    ('referral_incentives','professional_id','delete'),
    ('suspicious_activity','user_id','delete'),
    ('password_history','user_id','delete'),
    ('session_invalidations','user_id','delete'),
    ('referrals','requester_id','delete'),
    ('referrals','professional_id','delete'),
    ('messages','sender_id','delete'),
    ('conversations','user_a_id','delete'),
    ('conversations','user_b_id','delete'),
    ('referral_incentives','approved_by','nullify'),
    ('company_members','invited_by','nullify'),
    ('state_history','changed_by','nullify'),
    ('screening_attempts','reviewed_by','nullify'),
    ('platform_settings','updated_by','nullify'),
    ('announcements','created_by','nullify'),
    ('matches','professional_id','nullify')
  ) AS t(table_name, column_name, mode)
)
SELECT 'P2' AS probe,
       c.conrelid::regclass::text AS table_name,
       a.attname                  AS column_name,
       c.conname                  AS constraint_name,
       c.confdeltype              AS on_delete,   -- c=CASCADE n=SET NULL a=NO ACTION r=RESTRICT d=SET DEFAULT
       cardinality(c.conkey)      AS column_count,
       CASE
         WHEN c.confdeltype IN ('c','n')           THEN 'auto (FK handles it)'
         WHEN cardinality(c.conkey) > 1            THEN 'UNCOVERED-multi-column'
         WHEN EXISTS (SELECT 1 FROM pairs p
                       WHERE p.table_name = c.conrelid::regclass::text
                         AND p.column_name = a.attname
                         AND p.mode = 'delete')    THEN 'covered-delete'
         WHEN EXISTS (SELECT 1 FROM pairs p
                       WHERE p.table_name = c.conrelid::regclass::text
                         AND p.column_name = a.attname
                         AND p.mode = 'nullify')   THEN 'covered-nullify'
         ELSE 'UNCOVERED'
       END AS coverage
  FROM pg_constraint c
  JOIN pg_attribute a
    ON a.attrelid = c.conrelid
   AND a.attnum   = c.conkey[1]
 WHERE c.contype = 'f'
   AND c.confrelid = 'public.users'::regclass
   AND c.conrelid  <> 'public.users'::regclass
 ORDER BY coverage DESC, table_name, column_name;

-- P3. incoming FKs on auth.users (informational)
SELECT 'P3' AS probe,
       c.conrelid::regclass::text AS table_name,
       a.attname                  AS column_name,
       c.confdeltype              AS on_delete
  FROM pg_constraint c
  JOIN pg_attribute a
    ON a.attrelid = c.conrelid
   AND a.attnum   = c.conkey[1]
 WHERE c.contype = 'f'
   AND c.confrelid = 'auth.users'::regclass
 ORDER BY table_name, column_name;

-- P4. existence matrix for every pair the RPC touches
WITH pairs AS (
  SELECT * FROM (VALUES
    ('notifications','user_id','delete'),
    ('bookmarks','user_id','delete'),
    ('reports','reporter_id','delete'),
    ('admin_logs','admin_id','delete'),
    ('profiles_job_seeker','user_id','delete'),
    ('profiles_professional','user_id','delete'),
    ('profiles_recruiter','user_id','delete'),
    ('applications','candidate_id','delete'),
    ('profile_drafts','user_id','delete'),
    ('trust_scores','user_id','delete'),
    ('profile_skills','profile_id','delete'),
    ('verification_requests','user_id','delete'),
    ('screening_attempts','candidate_id','delete'),
    ('matches','candidate_id','delete'),
    ('profile_history','user_id','delete'),
    ('trust_score_adjustments','user_id','delete'),
    ('notification_preferences','user_id','delete'),
    ('professional_capacities','user_id','delete'),
    ('error_logs','user_id','delete'),
    ('job_alerts','user_id','delete'),
    ('company_members','user_id','delete'),
    ('screening_references','candidate_id','delete'),
    ('referral_incentives','professional_id','delete'),
    ('suspicious_activity','user_id','delete'),
    ('password_history','user_id','delete'),
    ('session_invalidations','user_id','delete'),
    ('referrals','requester_id','delete'),
    ('referrals','professional_id','delete'),
    ('messages','sender_id','delete'),
    ('conversations','user_a_id','delete'),
    ('conversations','user_b_id','delete'),
    ('referral_incentives','approved_by','nullify'),
    ('company_members','invited_by','nullify'),
    ('state_history','changed_by','nullify'),
    ('screening_attempts','reviewed_by','nullify'),
    ('platform_settings','updated_by','nullify'),
    ('announcements','created_by','nullify'),
    ('matches','professional_id','nullify')
  ) AS t(table_name, column_name, mode)
)
SELECT 'P4' AS probe,
       p.table_name,
       p.column_name,
       p.mode,
       (to_regclass('public.' || p.table_name) IS NOT NULL) AS table_exists,
       EXISTS (SELECT 1
                 FROM information_schema.columns ic
                WHERE ic.table_schema = 'public'
                  AND ic.table_name   = p.table_name
                  AND ic.column_name  = p.column_name) AS column_exists,
       (SELECT ic.is_nullable
          FROM information_schema.columns ic
         WHERE ic.table_schema = 'public'
           AND ic.table_name   = p.table_name
           AND ic.column_name  = p.column_name) AS is_nullable,
       CASE
         WHEN to_regclass('public.' || p.table_name) IS NULL
           THEN 'expected-missing (migration-36 not run) or table absent'
         WHEN NOT EXISTS (SELECT 1
                            FROM information_schema.columns ic
                           WHERE ic.table_schema = 'public'
                             AND ic.table_name   = p.table_name
                             AND ic.column_name  = p.column_name)
           THEN 'FAIL - fix pair before running RPC'
         ELSE 'PASS'
       END AS state
  FROM pairs p
 ORDER BY state, p.table_name, p.column_name;

-- P5. public.users -> auth.users FK (informs delete order; RPC does
--     public first, then auth, which is safe for any value here)
SELECT 'P5' AS probe,
       c.conname AS constraint_name,
       c.confdeltype AS on_delete
  FROM pg_constraint c
 WHERE c.contype = 'f'
   AND c.conrelid  = 'public.users'::regclass
   AND c.confrelid = 'auth.users'::regclass;

-- P6. RLS force flag on public.users
SELECT 'P6' AS probe,
       c.relname,
       c.relrowsecurity     AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
  FROM pg_class c
 WHERE c.oid = 'public.users'::regclass;

-- P7. auth.uid() + roles
SELECT 'P7' AS probe,
       EXISTS (SELECT 1 FROM pg_proc p
                 JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'auth' AND p.proname = 'uid') AS auth_uid_exists,
       EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') AS role_authenticated,
       EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AS role_anon,
       EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') AS role_service_role;

-- P8. pre-existing EXECUTE grants on the function (0 rows expected first run;
--     joined through pg_catalog so it cannot error while the function is absent)
SELECT 'P8' AS probe,
       r.rolname AS grantee,
       has_function_privilege(r.rolname, p.oid, 'EXECUTE') AS can_execute
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  CROSS JOIN pg_roles r
 WHERE n.nspname = 'public'
   AND p.proname = 'delete_my_account'
   AND r.rolname IN ('public', 'anon', 'authenticated', 'service_role');

-- P9. rules on public tables/views that silently swallow writes (read-only).
--     DO INSTEAD NOTHING makes an UPDATE/DELETE a no-op: 0 rows, NO error —
--     the RPC would believe it nulled a column while the old value survives,
--     and the later users-row DELETE then fails with 23503 (safe rollback).
--     EXPECT: zero rows. A state_history_no_update hit + P2 showing
--     state_history.changed_by as NO ACTION = deletion blocked for any
--     account referenced there: send me both results before running the RPC.
SELECT 'P9' AS probe,
       schemaname,
       tablename,
       rulename,
       definition
  FROM pg_rules
 WHERE schemaname = 'public'
   AND rulename <> '_RETURN'
 ORDER BY tablename, rulename;
