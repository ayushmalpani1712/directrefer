-- ============================================================================
-- 42 POSTCHECK SUMMARY — every remaining gate in ONE result grid (READ-ONLY)
-- ============================================================================
-- Why this file exists: the SQL Editor only displays the LAST statement's
-- result, so 42-features-postcheck.sql showed only PC10. REST probes already
-- proved (2026-12-02): all 9 tables exist, all PC5 columns exist,
-- consent_version default = 'v2.0', deny-all tables return 42501 for
-- authenticated (grant revoked) yet stay exposed to PostgREST (service_role
-- grant intact), and the 8 new tables have 0 rows. What REST cannot see —
-- RLS flags, the exact policy inventory, FK delete rules, enum values, the
-- trigger, and the anon/public policy scan — is packed below.
--
-- WHAT I NEED: paste the full grid (text or screenshot). I check for
--   * any 'STOP' verdict  -> send it back, do not proceed
--   * PC1: 9 rows rls=true with policy counts 0/0/0/2/2/6/4/3/3
--   * PC2: exactly 20 rows, every roles={authenticated}
--   * PC3: deny-all = policies 0, authenticated false, service_role true
--   * PC4: 12 rows MATCH
--   * PC6/PC7: OK
--   * PC8: 0 rows on the 8 new tables; trust_score_adjustments = its 2
--          pre-existing rows (1 organic + 1 C8-test residue -> database/43)
--   * PC9: 0
-- ============================================================================

WITH
pc1 AS (
  SELECT 'PC1' AS probe, t.table_name AS item,
         'exists=' || (to_regclass('public.' || t.table_name) IS NOT NULL)::text ||
         ', rls=' || COALESCE((SELECT c.relrowsecurity::text FROM pg_class c
                                WHERE c.oid = to_regclass('public.' || t.table_name)), 'false') ||
         ', policies=' || (SELECT count(*)::text FROM pg_policies p
                            WHERE p.schemaname = 'public' AND p.tablename = t.table_name) AS value,
         CASE WHEN to_regclass('public.' || t.table_name) IS NULL THEN 'STOP: table missing'
              WHEN NOT COALESCE((SELECT c.relrowsecurity FROM pg_class c
                                  WHERE c.oid = to_regclass('public.' || t.table_name)), false)
                THEN 'STOP: RLS not enabled'
              WHEN (SELECT count(*) FROM pg_policies p
                     WHERE p.schemaname = 'public' AND p.tablename = t.table_name) <> t.expected_policies
                THEN 'STOP: expected ' || t.expected_policies || ' policies'
              ELSE 'OK (expected ' || t.expected_policies || ' policies)' END AS verdict
  FROM (VALUES ('password_history', 0), ('session_invalidations', 0), ('connection_stats', 0),
               ('suspicious_activity', 2), ('trust_score_adjustments', 2), ('company_members', 6),
               ('screening_references', 4), ('referral_incentives', 3), ('job_alerts', 3))
       AS t(table_name, expected_policies)
),
pc2 AS (
  SELECT 'PC2' AS probe, p.tablename || '.' || p.policyname AS item,
         p.cmd || ', roles={' || array_to_string(p.roles, ',') || '}' AS value,
         CASE WHEN p.roles && ARRAY['anon', 'public']::name[] THEN 'STOP: exposed to anon/public'
              ELSE 'OK (authenticated only)' END AS verdict
  FROM pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename IN ('password_history', 'session_invalidations', 'suspicious_activity',
                        'trust_score_adjustments', 'company_members', 'screening_references',
                        'referral_incentives', 'connection_stats', 'job_alerts')
),
pc3 AS (
  SELECT 'PC3' AS probe, t.table_name AS item,
         'policies=' || (SELECT count(*)::text FROM pg_policies p
                          WHERE p.schemaname = 'public' AND p.tablename = t.table_name) ||
         ', authenticated_select=' || has_table_privilege('authenticated', 'public.' || t.table_name, 'SELECT')::text ||
         ', service_role_select=' || has_table_privilege('service_role', 'public.' || t.table_name, 'SELECT')::text AS value,
         CASE WHEN (SELECT count(*) FROM pg_policies p
                     WHERE p.schemaname = 'public' AND p.tablename = t.table_name) = 0
                   AND NOT has_table_privilege('authenticated', 'public.' || t.table_name, 'SELECT')
                   AND has_table_privilege('service_role', 'public.' || t.table_name, 'SELECT')
              THEN 'OK (deny-all, still exposed)'
              ELSE 'STOP: deny-all not as designed' END AS verdict
  FROM (VALUES ('password_history'), ('session_invalidations'), ('connection_stats')) AS t(table_name)
),
pc4 AS (
  SELECT 'PC4' AS probe, e.table_name || '.' || e.column_name AS item,
         'expected=' || e.expected_rule || ', actual=' || COALESCE(rc.delete_rule, 'NO FK') AS value,
         CASE WHEN rc.delete_rule = e.expected_rule THEN 'MATCH'
              ELSE 'STOP: MISMATCH vs database/31 (delete_my_account)' END AS verdict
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
pc6 AS (
  SELECT 'PC6' AS probe, 'team_role enum' AS item,
         COALESCE((SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)::text
                     FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
                    WHERE t.typname = 'team_role'), 'null') AS value,
         CASE WHEN (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
                      FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
                     WHERE t.typname = 'team_role') = ARRAY['owner','admin','recruiter','viewer']
              THEN 'OK (4 expected values)'
              ELSE 'STOP: missing or unexpected team_role values' END AS verdict
),
pc7 AS (
  SELECT 'PC7' AS probe, 'quality-tier trigger' AS item,
         'fn=' || EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                           WHERE n.nspname = 'public' AND p.proname = 'assign_quality_tier')::text ||
         ', trigger_enabled=' || EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                                          JOIN pg_namespace n ON n.oid = c.relnamespace
                                         WHERE n.nspname = 'public' AND c.relname = 'screening_attempts'
                                           AND t.tgname = 'trg_assign_quality_tier'
                                           AND NOT t.tgisinternal AND t.tgenabled = 'O')::text ||
         ', attempt.quality_tier=' || EXISTS (SELECT 1 FROM information_schema.columns
                                               WHERE table_schema = 'public' AND table_name = 'screening_attempts'
                                                 AND column_name = 'quality_tier')::text AS value,
         CASE WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                            WHERE n.nspname = 'public' AND p.proname = 'assign_quality_tier')
                   AND EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                                JOIN pg_namespace n ON n.oid = c.relnamespace
                               WHERE n.nspname = 'public' AND c.relname = 'screening_attempts'
                                 AND t.tgname = 'trg_assign_quality_tier'
                                 AND NOT t.tgisinternal AND t.tgenabled = 'O')
                   AND EXISTS (SELECT 1 FROM information_schema.columns
                                WHERE table_schema = 'public' AND table_name = 'screening_attempts'
                                  AND column_name = 'quality_tier')
              THEN 'OK (fn + enabled trigger + column)'
              ELSE 'STOP: trigger chain incomplete' END AS verdict
),
pc8 AS (
  SELECT 'PC8' AS probe, 'password_history' AS item,
         (SELECT count(*) FROM public.password_history)::text AS value,
         CASE WHEN (SELECT count(*) FROM public.password_history) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END AS verdict
  UNION ALL
  SELECT 'PC8', 'session_invalidations', (SELECT count(*) FROM public.session_invalidations)::text,
         CASE WHEN (SELECT count(*) FROM public.session_invalidations) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'suspicious_activity', (SELECT count(*) FROM public.suspicious_activity)::text,
         CASE WHEN (SELECT count(*) FROM public.suspicious_activity) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'company_members', (SELECT count(*) FROM public.company_members)::text,
         CASE WHEN (SELECT count(*) FROM public.company_members) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'screening_references', (SELECT count(*) FROM public.screening_references)::text,
         CASE WHEN (SELECT count(*) FROM public.screening_references) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'referral_incentives', (SELECT count(*) FROM public.referral_incentives)::text,
         CASE WHEN (SELECT count(*) FROM public.referral_incentives) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'connection_stats', (SELECT count(*) FROM public.connection_stats)::text,
         CASE WHEN (SELECT count(*) FROM public.connection_stats) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'job_alerts', (SELECT count(*) FROM public.job_alerts)::text,
         CASE WHEN (SELECT count(*) FROM public.job_alerts) = 0
              THEN 'OK (0 rows, no test data)' ELSE 'STOP: unexpected rows' END
  UNION ALL
  SELECT 'PC8', 'trust_score_adjustments', (SELECT count(*) FROM public.trust_score_adjustments)::text,
         CASE WHEN (SELECT count(*) FROM public.trust_score_adjustments) = 2
              THEN 'info — 1 organic row + 1 C8-test residue (run database/43 next)'
              WHEN (SELECT count(*) FROM public.trust_score_adjustments) = 1
              THEN 'OK (1 organic row; C8 residue already cleaned by database/43)'
              ELSE 'STOP: unexpected row count on trust_score_adjustments' END
),
pc9 AS (
  SELECT 'PC9' AS probe, 'anon/public policies on the 9 tables' AS item,
         count(*)::text AS value,
         CASE WHEN count(*) = 0 THEN 'OK (none)' ELSE 'STOP: policy open to anon/public' END AS verdict
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('password_history', 'session_invalidations', 'suspicious_activity',
                      'trust_score_adjustments', 'company_members', 'screening_references',
                      'referral_incentives', 'connection_stats', 'job_alerts')
    AND (roles && ARRAY['anon', 'public']::name[])
)
SELECT probe, item, value, verdict FROM (
  SELECT * FROM pc1
  UNION ALL SELECT * FROM pc2
  UNION ALL SELECT * FROM pc3
  UNION ALL SELECT * FROM pc4
  UNION ALL SELECT * FROM pc6
  UNION ALL SELECT * FROM pc7
  UNION ALL SELECT * FROM pc8
  UNION ALL SELECT * FROM pc9
) all_probes
ORDER BY probe, item;
