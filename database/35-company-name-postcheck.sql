-- ============================================================================
-- 35 POSTCHECK — safe default for company_name  (audit C10)
-- ============================================================================
-- READ-ONLY. Run after 35-company-name-default.sql, paste the full result.
-- ============================================================================

-- PC1. default present, NOT NULL retained
SELECT 'PC1' AS probe,
       c.table_name,
       c.is_nullable,
       COALESCE(c.column_default, '<none>') AS column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name IN ('profiles_professional', 'profiles_recruiter')
  AND c.column_name = 'company_name'
ORDER BY c.table_name;
-- EXPECT: is_nullable = 'NO' (constraint NOT loosened),
--         column_default = ''::text  (shown as ''::text or the empty string literal).

-- PC2. no NULL company_name anywhere (nothing was rewritten)
SELECT 'PC2' AS probe,
       'profiles_professional' AS table_name,
       count(*) FILTER (WHERE company_name IS NULL) AS null_company_name
FROM public.profiles_professional
UNION ALL
SELECT 'PC2', 'profiles_recruiter', count(*) FILTER (WHERE company_name IS NULL)
FROM public.profiles_recruiter;
-- EXPECT: 0 / 0.

-- PC3. remaining NOT NULL-no-default columns across the profile tables
--      (same query as preflight P2 — anything other than company_name still
--       standing is a second latent 23502 and must be reported)
SELECT 'PC3' AS probe,
       table_name,
       column_name,
       data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('profiles_professional', 'profiles_recruiter', 'profiles_job_seeker')
  AND is_nullable = 'NO'
  AND column_default IS NULL
  AND column_name <> 'user_id'
ORDER BY table_name, ordinal_position;
-- EXPECT: no rows.
