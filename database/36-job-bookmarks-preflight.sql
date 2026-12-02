-- ============================================================================
-- 36 PREFLIGHT — job_bookmarks table for job bookmarking  (audit C6)
-- ============================================================================
-- WHY: bookmarks.professional_id has an FK to users(id), so inserting a JOB id
-- there fails 23503. Reproduced live 2026-12-01 on Browse Jobs:
--   POST /rest/v1/bookmarks -> 409
--   {"code":"23503","message":"insert or update on table \"bookmarks\" violates
--    foreign key constraint \"bookmarks_professional_id_fkey\""}
-- while RecruiterJobs.tsx:105 toasted success anyway.
--
-- READ-ONLY. Run in SQL editor, paste the full result.
-- Run order: 36-preflight -> (paste) -> 36-create -> 36-postcheck
-- ============================================================================

-- P1. does job_bookmarks already exist?
SELECT 'P1' AS probe, to_regclass('public.job_bookmarks') AS job_bookmarks;
-- EXPECT: null (table does not exist yet).

-- P2. live shape of bookmarks (documents the professional-only contract)
SELECT 'P2' AS probe, column_name, data_type, is_nullable, COALESCE(column_default, '<none>') AS column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'bookmarks'
ORDER BY ordinal_position;

-- P3. FKs on bookmarks (expect professional_id -> public.users)
SELECT 'P3' AS probe,
       c.conname,
       a.attname            AS column_name,
       rf.relname           AS referenced_table,
       c.confdeltype        AS on_delete   -- c=CASCADE n=SET NULL a=NO ACTION r=RESTRICT
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
JOIN pg_class rf    ON rf.oid = c.confrelid
WHERE c.contype = 'f' AND c.conrelid = 'public.bookmarks'::regclass
ORDER BY c.conname;

-- P4. RLS policy inventory on bookmarks (convention the new table will mirror)
SELECT 'P4' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'bookmarks'
ORDER BY policyname;

-- P5. grants on bookmarks (role-by-role; new table will mirror the tight set)
SELECT 'P5' AS probe, grantee, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.table_privileges
WHERE table_schema = 'public' AND table_name = 'bookmarks'
GROUP BY grantee
ORDER BY grantee;

-- P6. jobs table exists (target of the new job_id FK) + live row counts
SELECT 'P6' AS probe,
       to_regclass('public.jobs') AS jobs_table,
       (SELECT count(*) FROM public.jobs) AS jobs_total;

-- P7. delete-account safety preview: how the 31-delete-account RPC will see
--     an incoming FK on public.users (31-delete-account-rpc.sql:153 skips
--     confdeltype 'c'/'n', preflight P2 classifies them 'auto')
SELECT 'P7' AS probe,
       c.conrelid::regclass::text AS table_name,
       a.attname                  AS column_name,
       c.confdeltype              AS on_delete,
       CASE WHEN c.confdeltype IN ('c','n') THEN 'auto (FK handles it)'
            ELSE 'MUST BE covered by the RPC lists' END AS coverage
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.contype = 'f' AND c.confrelid = 'public.users'::regclass
  AND c.conrelid <> 'public.users'::regclass
ORDER BY coverage, table_name;
-- EXPECT: every row 'auto (FK handles it)' (all users-FKs CASCADE today).
-- The new job_bookmarks.user_id will be created WITH ON DELETE CASCADE so it
-- stays in this class and account deletion remains unblocked.
