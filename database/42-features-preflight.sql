-- ============================================================================
-- 42 PREFLIGHT — V2 missing features (migration-36-features.sql port)  READ-ONLY
-- ============================================================================
-- Run BEFORE 42-features-create.sql and paste the full result. No writes here.
--
-- Why: v2-schema/migration-36-features.sql was never applied (C2: all 8 tables
-- table_exists=false per user-pasted Q5 2026-11-29). This file inventories the
-- live state so 42-features-create.sql can be safe to run:
--   * which of the 9 target tables already exist (and with what RLS/policies)
--   * whether screening_references is in the OLD shape (migrate-screening-v1.sql)
--     — the create file ABORTS before any DDL if so
--   * whether trust_score_adjustments was already created by 28 (RLS+2 policies)
--   * whether the quality-tier trigger can run (needs screening_attempts.quality_tier)
--   * current FK delete rules vs what database/31 expects (delete_my_account)
--
-- EXPECTED before the fix: P1 shows the 8 C2 tables MISSING (job_alerts,
-- password_history, session_invalidations, suspicious_activity, company_members,
-- screening_references, referral_incentives, connection_stats) plus
-- trust_score_adjustments possibly present via 28.
-- ============================================================================

-- P1. census of the 9 tables the migration creates: existence, RLS, policies, rows
WITH targets(t) AS (
  VALUES ('password_history'), ('session_invalidations'), ('suspicious_activity'),
         ('trust_score_adjustments'), ('company_members'), ('screening_references'),
         ('referral_incentives'), ('connection_stats'), ('job_alerts')
)
SELECT 'P1' AS probe,
       t AS table_name,
       (to_regclass('public.' || t) IS NOT NULL) AS exists,
       COALESCE((SELECT c.relrowsecurity FROM pg_class c
                  WHERE c.oid = to_regclass('public.' || t)), false) AS rls_enabled,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = t) AS policy_count,
       CASE WHEN to_regclass('public.' || t) IS NULL THEN -1
            ELSE (SELECT count(*) FROM pg_class c
                   WHERE c.oid = to_regclass('public.' || t)) END AS approx_rows_hint
FROM targets
ORDER BY table_name;
-- (approx_rows_hint is a catalog placeholder; real row counts = P9 below.)

-- P2. columns the client/new trigger needs: exist?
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
SELECT 'P2' AS probe, c.tbl AS table_name, c.col AS column_name,
       EXISTS (SELECT 1 FROM information_schema.columns k
                WHERE k.table_schema = 'public' AND k.table_name = c.tbl
                  AND k.column_name = c.col) AS present
FROM cols c
ORDER BY c.tbl, c.col;
-- EXPECTED: all false except screening_references/referral_incentives/job_alerts
-- rows (present = whether a pre-existing shape has them).

-- P3. team_role enum (needed by company_members.role)
SELECT 'P3' AS probe,
       (to_regtype('public.team_role') IS NOT NULL) AS type_exists,
       (SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
          FROM pg_type t
          JOIN pg_enum e ON e.enumtypid = t.oid
         WHERE t.typname = 'team_role') AS enum_values;
-- EXPECTED: type_exists = false (or true with the 4 values if partially applied).

-- P4. quality-tier trigger preconditions (SCRN-011)
SELECT 'P4' AS probe,
       EXISTS (SELECT 1 FROM pg_proc p
                 JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'assign_quality_tier') AS fn_exists,
       EXISTS (SELECT 1 FROM pg_trigger t
                 JOIN pg_class c ON c.oid = t.tgrelid
                 JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relname = 'screening_attempts'
                  AND t.tgname = 'trg_assign_quality_tier' AND NOT t.tgisinternal) AS trigger_exists,
       EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'screening_attempts'
                  AND column_name = 'quality_tier') AS attempt_has_quality_tier;
-- CRITICAL: migration-36's trigger assigns NEW.quality_tier but the column does
-- not exist on screening_attempts (schema.sql:697-709) -> runtime 42703 on most
-- inserts. 42-features-create.sql adds the column first. trigger_exists=true
-- with attempt_has_quality_tier=false would mean a broken live trigger.

-- P5. screening_references shape: absent / NEW (42's candidate_id) / OLD (v1's user_id)
SELECT 'P5' AS probe,
       (to_regclass('public.screening_references') IS NOT NULL) AS table_exists,
       EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'screening_references'
                  AND column_name = 'candidate_id') AS has_new_shape,
       EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'screening_references'
                  AND column_name = 'user_id') AS has_old_shape,
       (SELECT string_agg(k.column_name, ', ' ORDER BY k.ordinal_position)
          FROM information_schema.columns k
         WHERE k.table_schema = 'public' AND k.table_name = 'screening_references') AS columns;
-- EXPECTED: table_exists = false. If table_exists=true AND has_old_shape=true,
-- STOP: 42-features-create.sql aborts before any DDL (old shape conflicts with
-- database/31 which expects screening_references.candidate_id).

-- P6. trust_score_adjustments: did 28 already create it (RLS + 2 policies)?
SELECT 'P6' AS probe,
       (to_regclass('public.trust_score_adjustments') IS NOT NULL) AS table_exists,
       COALESCE((SELECT c.relrowsecurity FROM pg_class c
                  WHERE c.oid = to_regclass('public.trust_score_adjustments')), false) AS rls_enabled,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = 'trust_score_adjustments') AS policy_count,
       (SELECT string_agg(a.attname || ':' || CASE WHEN a.attnotnull THEN 'NOT NULL' ELSE 'null' END, ', '
                          ORDER BY a.attnum)
          FROM pg_attribute a
         WHERE a.attrelid = to_regclass('public.trust_score_adjustments')
           AND a.attname IN ('adjustment', 'reason', 'category')) AS column_nullability;
-- EXPECTED (from database/28 line 745-779 or live prior state): table_exists=true,
-- rls_enabled=true, policy_count=2, reason/category nullable (28's shape).

-- P7. FK delete rules vs database/31 expectations (delete_my_account alignment)
WITH expected(table_name, column_name, expected_rule) AS (
  VALUES ('job_alerts', 'user_id', 'CASCADE'),                     -- 31: auto (FK to auth.users)
         ('company_members', 'user_id', 'CASCADE'),                -- 31: delete
         ('company_members', 'invited_by', 'SET NULL'),            -- 31: nullify
         ('screening_references', 'candidate_id', 'CASCADE'),      -- 31: delete
         ('referral_incentives', 'professional_id', 'CASCADE'),    -- 31: delete
         ('referral_incentives', 'approved_by', 'SET NULL'),       -- 31: nullify
         ('password_history', 'user_id', 'CASCADE'),               -- 31: delete
         ('session_invalidations', 'user_id', 'CASCADE'),          -- 31: delete
         ('suspicious_activity', 'user_id', 'SET NULL'),           -- 31: accepts c/n as auto
         ('suspicious_activity', 'resolved_by', 'SET NULL'),      -- 31 RPC: NO ACTION here = blocker (not in its null_pairs)
         ('trust_score_adjustments', 'user_id', 'CASCADE')         -- 31: delete
)
SELECT 'P7' AS probe,
       e.table_name, e.column_name, e.expected_rule,
       CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN 'table missing'
            WHEN con.oid IS NULL THEN 'NO FK'
            ELSE CASE con.confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL'
                                      WHEN 'a' THEN 'NO ACTION' WHEN 'd' THEN 'SET DEFAULT'
                                      WHEN 'r' THEN 'RESTRICT' END
       END AS actual_rule,
       CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN 'pending (table absent)'
            WHEN con.oid IS NULL THEN 'MISMATCH — FK missing, send this row back'
            WHEN con.confdeltype = CASE e.expected_rule WHEN 'CASCADE' THEN 'c'
                                                        WHEN 'SET NULL' THEN 'n' END
              THEN 'MATCH'
            ELSE 'MISMATCH — send this row back before running anything' END AS verdict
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
-- EXPECTED: 'pending (table absent)' for the 8 C2 tables; MATCH for
-- trust_score_adjustments if 28 created it.

-- P8. real row counts of every target table (static SQL can't reference a
--     possibly-missing relation, so this runs as guarded dynamic SQL via NOTICEs).
--     EXPECTED: 'table missing' for the 8 C2 tables, 0 rows for any that exist.
DO $$
DECLARE r text; n bigint;
BEGIN
  FOREACH r IN ARRAY ARRAY['password_history','session_invalidations','suspicious_activity',
                           'trust_score_adjustments','company_members','screening_references',
                           'referral_incentives','connection_stats','job_alerts'] LOOP
    IF to_regclass('public.' || r) IS NULL THEN
      RAISE NOTICE 'P8| % | table missing', r;
    ELSE
      EXECUTE format('SELECT count(*) FROM public.%I', r) INTO n;
      RAISE NOTICE 'P8| % | % rows', r, n;
    END IF;
  END LOOP;
END $$;

-- P9. applications UPDATE policy (informational): database/19 added its
--     company_members branch only if the table existed AT THAT TIME — it did
--     not, so creating the table now does not widen that policy (no loosening;
--     team-based application visibility stays a future change).
SELECT 'P9' AS probe, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'applications' AND cmd = 'UPDATE';
-- Informational only — note whether the qual mentions company_members.
