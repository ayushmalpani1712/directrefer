-- ============================================================================
-- 71 PREFLIGHT: read-only. Run before database/71-profile-languages.sql.
-- ============================================================================
-- Expect: 0 rows from section 1 (no languages column yet on either table).
-- Section 2 lists what signed-out visitors (anon) can read on each table. If
-- anon holds a table-wide SELECT on profiles_professional, the new column will
-- be readable signed out too. Job seeker languages are signed-in only
-- (database/30), so tell the owner before applying in that case.
-- ============================================================================

SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('profiles_professional', 'profiles_recruiter')
  AND column_name = 'languages';

SELECT table_name, privilege_type, 'table-wide' AS scope
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee = 'anon'
  AND table_name IN ('profiles_professional', 'profiles_recruiter')
UNION ALL
SELECT table_name, privilege_type, 'column ' || column_name
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND grantee = 'anon'
  AND table_name IN ('profiles_professional', 'profiles_recruiter')
ORDER BY 1, 3;
