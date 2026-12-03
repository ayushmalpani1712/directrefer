-- ============================================================================
-- 48 PREFLIGHT — profile_drafts unique constraint for autosave upsert (read-only)
-- ============================================================================
-- WHY: profile draft autosave 400s. Client call (src/hooks/useProfileDraft.ts:31):
--     supabase.from('profile_drafts')
--       .upsert({ user_id: userId, form_data: nonEmpty }, { onConflict: 'user_id' })
-- which sends POST /profile_drafts?on_conflict=user_id with
-- Prefer: resolution=merge-duplicates,return=representation.
--
-- REPRODUCED LIVE (2026-12-03, REST as e2e-student, exact call shape):
--     HTTP 400  {"code":"42P10",
--       "message":"there is no unique or exclusion constraint matching the ON CONFLICT specification"}
-- Also proved: two plain INSERTs with the SAME user_id both returned 201
-- (rows a4656047-... and 55029ad4-..., since deleted) => no unique index on
-- user_id exists today, and duplicate rows per user are possible.
--
-- CONFLICT KEY MUST MATCH THE CLIENT EXACTLY: the client sends the single
-- column 'user_id', so the fix must be UNIQUE on exactly (user_id) — a
-- composite key such as (user_id, updated_at) would NOT satisfy it.
--
-- WHAT THIS FILE CHECKS:
--   P1 table exists
--   P2 row count
--   P3 DUPLICATE CHECK (required by the plan): any user_id with >1 row —
--      these must be removed before UNIQUE can be added
--   P4 all indexes on the table (proves no single-column unique on user_id)
--   P5 RLS enabled (must stay enabled)
--   P6 policy snapshot (must be byte-identical after the fix — no loosening)
--
-- READ-ONLY: every statement is a SELECT. Safe to run any time.
-- Run order: 48-preflight -> 48-unique -> 48-postcheck.
-- ============================================================================

-- P1: table exists
SELECT '48-p1-table' AS probe,
       to_regclass('public.profile_drafts') IS NOT NULL AS exists;

-- P2: row count
SELECT '48-p2-rows' AS probe, count(*) AS rows
FROM public.profile_drafts;

-- P3: DUPLICATE CHECK — any user_id with more than one row (must be empty
-- before the fix, or the fix file deletes the older copies)
SELECT '48-p3-duplicates' AS probe,
       user_id, count(*) AS copies,
       min(created_at) AS oldest, max(updated_at) AS newest
FROM public.profile_drafts
GROUP BY user_id
HAVING count(*) > 1;
-- EXPECTED: 0 rows (table is empty as of 2026-12-03; this must stay true).

-- P4: every index on the table with its definition — proves whether a
-- single-column unique index on user_id already exists (the guard the fix uses)
SELECT '48-p4-indexes' AS probe,
       i.indisunique AS is_unique,
       i.indnkeyatts AS key_cols,
       pg_get_indexdef(i.indexrelid) AS definition
FROM pg_index i
JOIN pg_class c ON c.oid = i.indrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'profile_drafts'
ORDER BY i.indisunique DESC;
-- EXPECTED today: a unique index on (id) only (the PK) — NO unique on user_id.

-- P5: RLS enabled (must remain true after the fix)
SELECT '48-p5-rls' AS probe, relrowsecurity AS rls_enabled
FROM pg_class
WHERE oid = 'public.profile_drafts'::regclass;

-- P6: policy snapshot (must be identical after the fix)
SELECT '48-p6-policies' AS probe,
       policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profile_drafts'
ORDER BY policyname;
-- Paste ALL six probe results.
