-- ============================================================================
-- 36 POSTCHECK — job_bookmarks  (audit C6)
-- ============================================================================
-- READ-ONLY. Run after 36-job-bookmarks-create.sql, paste the full result.
-- ============================================================================

-- PC1. table + shape (user_id, job_id, created_at, unique(user_id, job_id))
SELECT 'PC1' AS probe, column_name, data_type, is_nullable, COALESCE(column_default, '<none>') AS column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'job_bookmarks'
ORDER BY ordinal_position;
-- EXPECT: id, user_id, job_id, created_at — user_id/job_id NOT NULL,
--         id default gen_random_uuid(), created_at default now().

-- PC2. keys + FK behaviour (both must CASCADE: protects delete_my_account)
SELECT 'PC2' AS probe, conname, contype, confdeltype
FROM pg_constraint
WHERE conrelid = 'public.job_bookmarks'::regclass
ORDER BY contype, conname;
-- EXPECT: pk (p), unique(user_id,job_id) (u), user_id -> users (f, confdeltype c),
--         job_id -> jobs (f, confdeltype c).

-- PC3. RLS enabled + exactly the 3 own-row policies
SELECT 'PC3' AS probe,
       relrowsecurity AS rls_enabled,
       (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'job_bookmarks') AS policy_count
FROM pg_class
WHERE oid = 'public.job_bookmarks'::regclass;

SELECT 'PC3b' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'job_bookmarks'
ORDER BY policyname;
-- EXPECT: rls_enabled = true, policy_count = 3;
--         SELECT/INSERT/DELETE all TO authenticated, all scoped to auth.uid().

-- PC4. grants (authenticated exactly SELECT/INSERT/DELETE; anon nothing)
SELECT 'PC4' AS probe, grantee, privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public' AND table_name = 'job_bookmarks'
ORDER BY grantee, privilege_type;
-- EXPECT: authenticated: DELETE, INSERT, SELECT — no UPDATE, no grantee anon.

-- PC5. delete-account coverage (mirrors 31-delete-account-preflight P2)
SELECT 'PC5' AS probe,
       a.attname AS column_name,
       c.confdeltype,
       CASE WHEN c.confdeltype IN ('c','n') THEN 'auto (FK handles it)'
            ELSE 'UNCOVERED' END AS coverage
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f' AND c.confrelid = 'public.users'::regclass
  AND c.conrelid = 'public.job_bookmarks'::regclass;
-- EXPECT: user_id, confdeltype c, 'auto (FK handles it)'.
