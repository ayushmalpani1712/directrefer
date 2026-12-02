-- ============================================================================
-- 42 PREFLIGHT SUMMARY — all gate probes in ONE result grid  (READ-ONLY)
-- ============================================================================
-- Why this file exists: the SQL Editor only displays the LAST statement's
-- result set, so running 42-features-preflight.sql shows only P9. This file
-- returns every must-review probe (P1-P7 + P9) as a single 35-row grid.
-- Run it and paste one screenshot (36-row grid).
--
-- WHAT I NEED FROM THE GRID:
--   * verdict 'STOP' anywhere  -> do NOT run 42-features-create.sql; send it back
--   * P5 verdict must be "OK (will be created in new shape)"
--   * P7 verdicts: 'pending (table absent)' for the 8 C2 tables,
--     'MATCH' for trust_score_adjustments, zero 'MISMATCH'
--   * P3 verdict OK (team_role absent or the 4 expected values)
-- Everything else is informational (expected pre-fix state).
-- (Row counts from the original P8 NOTICEs are optional — postcheck PC8
--  re-checks counts after the create.)
-- ============================================================================

WITH
p1 AS (
  SELECT 'P1' AS probe, t AS item,
         CASE WHEN to_regclass('public.' || t) IS NULL THEN 'table missing'
              ELSE 'exists, rls=' || (SELECT c.relrowsecurity::text FROM pg_class c WHERE c.oid = to_regclass('public.' || t))
                   || ', policies=' || (SELECT count(*)::text FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = t)
         END AS value,
         'info — 8 C2 tables expected missing; trust_score_adjustments expected present (via 28)' AS verdict
  FROM (VALUES ('password_history'), ('session_invalidations'), ('suspicious_activity'),
               ('trust_score_adjustments'), ('company_members'), ('screening_references'),
               ('referral_incentives'), ('connection_stats'), ('job_alerts')) AS x(t)
),
p2 AS (
  SELECT 'P2' AS probe, c.tbl || '.' || c.col AS item,
         EXISTS (SELECT 1 FROM information_schema.columns k
                  WHERE k.table_schema = 'public' AND k.table_name = c.tbl
                    AND k.column_name = c.col)::text AS value,
         'info — expected false pre-fix except screening_references/referral_incentives/job_alerts rows' AS verdict
  FROM (VALUES ('users', 'consent_version'), ('users', 'terms_version'), ('users', 'privacy_version'),
               ('screening_attempts', 'video_url'), ('screening_attempts', 'video_duration_seconds'),
               ('screening_attempts', 'quality_tier'), ('screening_criteria', 'validation_rules'),
               ('screening_references', 'candidate_id'), ('referral_incentives', 'professional_id'),
               ('job_alerts', 'keywords')) AS c(tbl, col)
),
p3 AS (
  SELECT 'P3' AS probe, 'team_role enum' AS item,
         'exists=' || (to_regtype('public.team_role') IS NOT NULL)::text ||
         ', values=' || COALESCE((SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)::text
                                    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
                                   WHERE t.typname = 'team_role'), 'null') AS value,
         CASE WHEN to_regtype('public.team_role') IS NULL THEN 'OK (will be created with 4 values)'
              WHEN (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
                      FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
                     WHERE t.typname = 'team_role')
                  = ARRAY['owner','admin','recruiter','viewer'] THEN 'OK (expected values)'
              ELSE 'STOP: existing team_role has unexpected values' END AS verdict
),
p4 AS (
  SELECT 'P4' AS probe, 'quality-tier trigger preconditions' AS item,
         'fn=' || EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                           WHERE n.nspname = 'public' AND p.proname = 'assign_quality_tier')::text ||
         ', trigger=' || EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                                  JOIN pg_namespace n ON n.oid = c.relnamespace
                                 WHERE n.nspname = 'public' AND c.relname = 'screening_attempts'
                                   AND t.tgname = 'trg_assign_quality_tier' AND NOT t.tgisinternal)::text ||
         ', attempt.quality_tier=' || EXISTS (SELECT 1 FROM information_schema.columns
                                               WHERE table_schema = 'public' AND table_name = 'screening_attempts'
                                                 AND column_name = 'quality_tier')::text AS value,
         'info — 42 adds screening_attempts.quality_tier before the trigger, repairing a broken live trigger if one exists' AS verdict
),
p5 AS (
  SELECT 'P5' AS probe, 'screening_references shape' AS item,
         'table_exists=' || (to_regclass('public.screening_references') IS NOT NULL)::text ||
         ', new_shape(candidate_id)=' || EXISTS (SELECT 1 FROM information_schema.columns
                                                  WHERE table_schema = 'public' AND table_name = 'screening_references'
                                                    AND column_name = 'candidate_id')::text ||
         ', old_shape(user_id)=' || EXISTS (SELECT 1 FROM information_schema.columns
                                             WHERE table_schema = 'public' AND table_name = 'screening_references'
                                               AND column_name = 'user_id')::text AS value,
         CASE WHEN to_regclass('public.screening_references') IS NULL THEN 'OK (will be created in new shape)'
              WHEN EXISTS (SELECT 1 FROM information_schema.columns
                            WHERE table_schema = 'public' AND table_name = 'screening_references'
                              AND column_name = 'candidate_id') THEN 'OK (already new shape)'
              ELSE 'STOP: old shape from migrate-screening-v1.sql — create file aborts' END AS verdict
),
p6 AS (
  SELECT 'P6' AS probe, 'trust_score_adjustments (28)' AS item,
         'exists=' || (to_regclass('public.trust_score_adjustments') IS NOT NULL)::text ||
         ', rls=' || COALESCE((SELECT c.relrowsecurity::text FROM pg_class c
                                WHERE c.oid = to_regclass('public.trust_score_adjustments')), 'false') ||
         ', policies=' || (SELECT count(*)::text FROM pg_policies p
                            WHERE p.schemaname = 'public' AND p.tablename = 'trust_score_adjustments') AS value,
         'info — expected exists=true, rls=true, policies=2 (created by database/28)' AS verdict
),
p7 AS (
  SELECT 'P7' AS probe, e.table_name || '.' || e.column_name AS item,
         'expected=' || e.expected_rule ||
         ', actual=' || CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN 'table missing'
                              ELSE COALESCE(rc.delete_rule, 'NO FK') END AS value,
         CASE WHEN to_regclass('public.' || e.table_name) IS NULL THEN 'pending (table absent)'
              WHEN rc.delete_rule = e.expected_rule THEN 'MATCH'
              ELSE 'STOP: MISMATCH vs database/31' END AS verdict
  FROM (VALUES ('job_alerts', 'user_id', 'CASCADE'),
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
               ('trust_score_adjustments', 'user_id', 'CASCADE')) AS e(table_name, column_name, expected_rule)
  LEFT JOIN information_schema.table_constraints tc
         ON tc.table_schema = 'public' AND tc.table_name = e.table_name
        AND tc.constraint_type = 'FOREIGN KEY'
  LEFT JOIN information_schema.key_column_usage kcu
         ON kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = 'public' AND kcu.table_name = e.table_name
        AND kcu.column_name = e.column_name
  LEFT JOIN information_schema.referential_constraints rc
         ON rc.constraint_name = tc.constraint_name
        AND rc.constraint_schema = 'public'
),
p9 AS (
  SELECT 'P9' AS probe, 'applications UPDATE policy' AS item,
         policyname || ', mentions company_members=' ||
         (position('company_members' in COALESCE(qual, '')) > 0)::text AS value,
         'info — 42 never touches this policy (no loosening)' AS verdict
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'applications' AND cmd = 'UPDATE'
)
SELECT probe, item, value, verdict FROM (
  SELECT * FROM p1
  UNION ALL SELECT * FROM p2
  UNION ALL SELECT * FROM p3
  UNION ALL SELECT * FROM p4
  UNION ALL SELECT * FROM p5
  UNION ALL SELECT * FROM p6
  UNION ALL SELECT * FROM p7
  UNION ALL SELECT * FROM p9
) all_probes
ORDER BY probe, item;
