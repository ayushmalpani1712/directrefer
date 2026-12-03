-- ============================================================================
-- 48 POSTCHECK — verify UNIQUE (user_id) on profile_drafts (read-only)
-- ============================================================================
-- Run AFTER 48-profile-drafts-unique.sql. Every statement is a SELECT.
--
-- EXPECTED AFTER THE FIX:
--   N1 constraint exists: 1 row, pg_get_constraintdef = "UNIQUE (user_id)"
--   N2 index exists:      1 row, indisunique = true, key_cols = 1,
--                         definition contains "user_id" (PostgREST accepts
--                         bare unique indexes for ON CONFLICT too)
--   N3 row count:         unchanged from preflight P2 (fix adds no rows)
--   N4 RLS:               true (unchanged)
--   N5 policies:          byte-identical to preflight P6 (no loosening)
--
-- Then confirm in the app: edit any profile field on the public form and let
-- the 2s autosave run — the POST /profile_drafts?on_conflict=user_id call
-- must return 201 (no more 400 42P10).
-- ============================================================================

-- N1: the constraint itself
SELECT '48-n1-constraint' AS probe,
       conname,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.profile_drafts'::regclass
  AND contype = 'u';
-- EXPECTED: 1 row — profile_drafts_user_id_key / UNIQUE (user_id)

-- N2: the backing index as PostgREST sees it
SELECT '48-n2-index' AS probe,
       i.indisunique AS is_unique,
       i.indnkeyatts AS key_cols,
       pg_get_indexdef(i.indexrelid) AS definition
FROM pg_index i
JOIN pg_class c ON c.oid = i.indrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'profile_drafts'
ORDER BY i.indisunique DESC;
-- EXPECTED: unique index on (user_id) present alongside the PK on (id)

-- N3: row count unchanged (fix adds no rows)
SELECT '48-n3-rows' AS probe, count(*) AS rows
FROM public.profile_drafts;

-- N4: RLS still enabled
SELECT '48-n4-rls' AS probe, relrowsecurity AS rls_enabled
FROM pg_class
WHERE oid = 'public.profile_drafts'::regclass;

-- N5: policies byte-identical to preflight P6
SELECT '48-n5-policies' AS probe,
       policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profile_drafts'
ORDER BY policyname;

-- Paste ALL five probe results.
