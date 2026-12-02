-- ============================================================================
-- 35b POSTCHECK — job_title default + full profile-table sweep  (audit C10)
-- ============================================================================
-- READ-ONLY. Run after 35b-job-title-default.sql, paste the full result.
-- ============================================================================

-- PC1. job_title now has a default, NOT NULL retained
SELECT 'PC1' AS probe,
       c.table_name,
       c.is_nullable,
       COALESCE(c.column_default, '<none>') AS column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name IN ('profiles_professional', 'profiles_recruiter')
  AND c.column_name = 'job_title'
ORDER BY c.table_name;
-- EXPECT: is_nullable = 'NO', column_default = ''::text.

-- PC2. full sweep: no NOT NULL-without-default column left in any of the
--      three profile tables (same query as 35 preflight P2 / postcheck PC3)
SELECT 'PC2' AS probe,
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
-- EXPECT: no rows. Any row = another latent 23502 (report immediately).

-- PC3. nothing rewritten (NULL audit across both columns)
SELECT 'PC3' AS probe,
       'profiles_professional' AS table_name,
       count(*) FILTER (WHERE company_name IS NULL) AS null_company_name,
       count(*) FILTER (WHERE job_title IS NULL)    AS null_job_title
FROM public.profiles_professional
UNION ALL
SELECT 'PC3',
       'profiles_recruiter',
       count(*) FILTER (WHERE company_name IS NULL),
       count(*) FILTER (WHERE job_title IS NULL)
FROM public.profiles_recruiter;
-- EXPECT: 0/0 on both rows.
