-- ============================================================================
-- 42 POSTCHECK — V2 missing features created, RLS least-privilege, 31-aligned
-- ============================================================================
-- READ-ONLY. Run after 42-features-create.sql, paste the full result.
-- Verifies: all 9 tables exist with RLS on; policy inventory is exactly what
-- the design says (own-row / party / admin — nothing wider, nothing to anon);
-- the 3 deny-all tables have zero policies and no authenticated grant (but
-- keep the service_role grant so they stay visible to PostgREST probes);
-- every FK to public.users is CASCADE/SET NULL as database/31 expects;
-- the quality-tier trigger can run (column present, trigger enabled);
-- all new tables have 0 rows (no test data).
-- ============================================================================

-- PC1. census: exists, RLS, policy count (catalog-only, safe even on failure)
WITH targets(t) AS (
  VALUES ('password_history'), ('session_invalidations'), ('suspicious_activity'),
         ('trust_score_adjustments'), ('company_members'), ('screening_references'),
         ('referral_incentives'), ('connection_stats'), ('job_alerts')
)
SELECT 'PC1' AS probe,
       t AS table_name,
       (to_regclass('public.' || t) IS NOT NULL) AS exists,
       COALESCE((SELECT c.relrowsecurity FROM pg_class c
                  WHERE c.oid = to_regclass('public.' || t)), false) AS rls_enabled,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = t) AS policy_count
FROM targets
ORDER BY table_name;
-- EXPECTED: 9 rows, all exists=true, rls_enabled=true.
-- Policy counts: password_history 0, session_invalidations 0, connection_stats 0,
-- trust_score_adjustments 2, suspicious_activity 2, company_members 6,
-- screening_references 4, referral_incentives 3, job_alerts 3. Total = 20.

-- PC2. full policy inventory for review (roles must be {authenticated} only)
SELECT 'PC2' AS probe, tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('password_history', 'session_invalidations', 'suspicious_activity',
                    'trust_score_adjustments', 'company_members', 'screening_references',
                    'referral_incentives', 'connection_stats', 'job_alerts')
ORDER BY tablename, policyname;
-- EXPECTED: exactly 20 rows (see PC1), every roles = {authenticated}.

-- PC3. deny-all tables: no client access, but service_role keeps exposure
SELECT 'PC3' AS probe, t AS table_name,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = t) AS policy_count,
       has_table_privilege('authenticated', 'public.' || t, 'SELECT') AS authenticated_can_select,
       has_table_privilege('service_role', 'public.' || t, 'SELECT') AS service_role_can_select
FROM (VALUES ('password_history'), ('session_invalidations'), ('connection_stats')) AS t(t);
-- EXPECTED: 3 rows — policy_count 0, authenticated_can_select false,
-- service_role_can_select true (true keeps the table in PostgREST's schema
-- cache so the Settings banner probe gets 42501 = "exists" instead of a
-- false "missing").

-- PC4. FK delete rules vs database/31 expectations (delete_my_account)
WITH expected(table_name, column_name, expected_rule) AS (
  VALUES ('job_alerts', 'user_id', 'CASCADE'),
         ('company_members', 'user_id', 'CASCADE'),
         ('company_members', 'invited_by', 'SET NULL'),
         ('screening_references', 'candidate_id', 'CASCADE'),
         ('screening_references', 'attempt_id', 'CASCADE'),
         ('referral_incentives', 'professional_id', 'CASCADE'),
         ('referral_incentives', 'approved_by', 'SET NULL'),
         ('password_history', 'user_id', 'CASCADE'),
         ('session_invalidations', 'user_id', 'CASCADE'),
         ('suspicious_activity', 'user_id', 'SET NULL'),
         ('suspicious_activity', 'resolved_by', 'SET NULL'),
         ('trust_score_adjustments', 'user_id', 'CASCADE')
)
SELECT 'PC4' AS probe,
       e.table_name, e.column_name, e.expected_rule,
       CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN 'table missing'
            WHEN con.oid IS NULL THEN 'NO FK'
            ELSE CASE con.confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL'
                                      WHEN 'a' THEN 'NO ACTION' WHEN 'd' THEN 'SET DEFAULT'
                                      WHEN 'r' THEN 'RESTRICT' END
       END AS actual_rule,
       CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN false
            WHEN con.oid IS NULL THEN false
            WHEN con.confdeltype = CASE e.expected_rule WHEN 'CASCADE' THEN 'c'
                                                        WHEN 'SET NULL' THEN 'n' END
              THEN true
            ELSE false
       END AS ok
FROM expected e
LEFT JOIN pg_attribute a
       ON a.attrelid = to_regclass('public.' || e.table_name)
      AND a.attname = e.column_name
      AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN pg_constraint con
       ON con.conrelid = a.attrelid
      AND con.contype = 'f'
      AND con.conkey = ARRAY[a.attnum]
ORDER BY e.table_name, e.column_name;
-- EXPECTED: 12 rows, every ok=true. Any ok=false = delete_my_account would
-- block or 31's probes would flag — send that row back before moving on.

-- PC5. columns the client/new trigger needs (all must be present now)
WITH cols(tbl, col) AS (
  VALUES ('users', 'consent_version'),
         ('users', 'terms_version'),
         ('users', 'privacy_version'),
         ('screening_attempts', 'video_url'),
         ('screening_attempts', 'video_duration_seconds'),
         ('screening_attempts', 'quality_tier'),
         ('screening_criteria', 'validation_rules'),
         ('screening_references', 'candidate_id'),
         ('referral_incentives', 'professional_id'),
         ('job_alerts', 'keywords')
)
SELECT 'PC5' AS probe, c.tbl AS table_name, c.col AS column_name,
       EXISTS (SELECT 1 FROM information_schema.columns k
                WHERE k.table_schema = 'public' AND k.table_name = c.tbl
                  AND k.column_name = c.col) AS present,
       (SELECT k.column_default FROM information_schema.columns k
         WHERE k.table_schema = 'public' AND k.table_name = c.tbl
           AND k.column_name = c.col) AS column_default
FROM cols c
ORDER BY c.tbl, c.col;
-- EXPECTED: 10 rows, all present=true; consent_version column_default = 'v2.0'.

-- PC6. team_role enum (needed by company_members.role)
SELECT 'PC6' AS probe,
       (to_regtype('public.team_role') IS NOT NULL) AS type_exists,
       (SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
          FROM pg_type t
          JOIN pg_enum e ON e.enumtypid = t.oid
         WHERE t.typname = 'team_role') AS enum_values;
-- EXPECTED: type_exists=true, enum_values = {owner,admin,recruiter,viewer}.

-- PC7. quality-tier trigger: function exists, trigger enabled, column present
SELECT 'PC7' AS probe,
       EXISTS (SELECT 1 FROM pg_proc p
                 JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'assign_quality_tier') AS fn_exists,
       EXISTS (SELECT 1 FROM pg_trigger t
                 JOIN pg_class c ON c.oid = t.tgrelid
                 JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relname = 'screening_attempts'
                  AND t.tgname = 'trg_assign_quality_tier'
                  AND NOT t.tgisinternal AND t.tgenabled = 'O') AS trigger_enabled,
       EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'screening_attempts'
                  AND column_name = 'quality_tier') AS attempt_has_quality_tier;
-- EXPECTED: all three true (trigger_enabled=false = disabled trigger; the
-- trigger would then never fire — send it back).

-- PC8. row counts of the 9 tables (no test data — dynamic, safe if partial)
DO $$
DECLARE r text; n bigint;
BEGIN
  FOREACH r IN ARRAY ARRAY['password_history','session_invalidations','suspicious_activity',
                           'trust_score_adjustments','company_members','screening_references',
                           'referral_incentives','connection_stats','job_alerts'] LOOP
    IF to_regclass('public.' || r) IS NULL THEN
      RAISE NOTICE 'PC8| % | TABLE MISSING', r;
    ELSE
      EXECUTE format('SELECT count(*) FROM public.%I', r) INTO n;
      RAISE NOTICE 'PC8| % | % rows', r, n;
    END IF;
  END LOOP;
END $$;
-- EXPECTED: 9 notices, every count = 0.

-- PC9. no policy on the 9 tables is available to anon or public
SELECT 'PC9' AS probe, tablename, policyname, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('password_history', 'session_invalidations', 'suspicious_activity',
                    'trust_score_adjustments', 'company_members', 'screening_references',
                    'referral_incentives', 'connection_stats', 'job_alerts')
  AND (roles && ARRAY['anon', 'public']::name[] OR roles @> ARRAY['public']::name[]);
-- EXPECTED: no rows.

-- PC10. applications UPDATE policy (informational — must be UNCHANGED by 42)
SELECT 'PC10' AS probe, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'applications' AND cmd = 'UPDATE';
-- Informational only: 42 does not touch existing policies, so this should be
-- byte-identical to what ran before (its company_members branch was never
-- added by database/19 because the table did not exist then — widening that
-- policy is a future, separately-reviewed change).
