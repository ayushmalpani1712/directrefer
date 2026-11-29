-- ============================================================================
-- 31. delete_my_account — POSTCHECK (read-only; run AFTER 31-delete-account-rpc.sql)
-- ============================================================================
-- Pure SELECTs: no DDL, no DML. Safe against production.
-- This file verifies the INSTALL only. It must NOT call delete_my_account
-- (that would delete a real account). The functional test is separate:
--
--   Functional test (after postcheck is green):
--     1. Log in as e2e-audit-20261127@directrefer.test (T1 cleanup account)
--     2. Settings -> Security -> Delete account -> confirm
--     3. EXPECT: toast "Account deleted successfully", landed on /
--     4. Verify: login with the same credentials is REJECTED (auth user gone)
--     5. Verify via session REST probe: users row for that id returns []
--     6. Zero console errors / zero 4xx on the delete call itself
--     Then ship the paired Settings.tsx change.
--
-- What each result means:
--   PC1 function installed: owner=postgres, is_security_definer=true,
--       result_type=jsonb, search_path contains public
--   PC2 GRANTS: authenticated=true, anon=false, PUBLIC=false
--       (any true for anon/PUBLIC = FAIL, fix grants before use)
--   PC3 coverage gate re-run — same as preflight P2:
--       EXPECT zero rows with coverage LIKE 'UNCOVERED%'
--   PC4 RLS force flag still false (SECURITY DEFINER can reach the rows)
--   PC5 NOTIFY reminder (the RPC file already sends it; PostgREST may need
--       a few seconds to reload the schema — a failed rpc call with
--       PGRST202 means wait and retry, not a broken install)
-- ============================================================================

-- PC1. function metadata
SELECT 'PC1' AS probe,
       l.rolname AS owner,
       p.prosecdef AS is_security_definer,
       pg_get_function_result(p.oid) AS result_type,
       pg_get_function_arguments(p.oid) AS args,
       coalesce(p.proconfig, ARRAY[]::text[]) AS function_config
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  JOIN pg_roles l     ON l.oid = p.proowner
 WHERE n.nspname = 'public'
   AND p.proname = 'delete_my_account';

-- PC2. EXECUTE grants (one row per role; authenticated must be the only true)
SELECT 'PC2' AS probe,
       r.rolname AS grantee,
       has_function_privilege(r.rolname, p.oid, 'EXECUTE') AS can_execute,
       CASE
         WHEN r.rolname = 'authenticated'
              AND has_function_privilege(r.rolname, p.oid, 'EXECUTE') THEN 'PASS'
         WHEN r.rolname IN ('anon', 'public')
              AND NOT has_function_privilege(r.rolname, p.oid, 'EXECUTE') THEN 'PASS'
         WHEN r.rolname = 'service_role' THEN 'info (unused by this feature)'
         ELSE 'FAIL - fix grants'
       END AS state
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  CROSS JOIN pg_roles r
 WHERE n.nspname = 'public'
   AND p.proname = 'delete_my_account'
   AND r.rolname IN ('public', 'anon', 'authenticated', 'service_role')
 ORDER BY r.rolname;

-- PC3. coverage gate (same classification as preflight P2)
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
SELECT 'PC3' AS probe,
       c.conrelid::regclass::text AS table_name,
       a.attname                  AS column_name,
       c.confdeltype              AS on_delete,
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

-- PC4. RLS force flag (must stay false for SECURITY DEFINER to reach rows)
SELECT 'PC4' AS probe,
       c.relname,
       c.relrowsecurity      AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
  FROM pg_class c
 WHERE c.oid = 'public.users'::regclass;

-- PC5. function present in catalog (expected: one row, true). PostgREST's
--      schema cache cannot be inspected from SQL — if a later rpc call fails
--      with PGRST202, wait a few seconds for the NOTIFY to land and retry;
--      that is cache timing, not a broken install.
SELECT 'PC5' AS probe,
       p.oid IS NOT NULL AS function_visible_in_catalog
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'delete_my_account';
