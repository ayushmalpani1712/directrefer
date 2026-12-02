-- ============================================================================
-- 46 VERIFY — IncentiveAdmin data path (READ-ONLY, no writes)
-- ============================================================================
-- WHY: the admin login for the browser test is unavailable (Google-only account,
-- OAuth blocked on localhost). This file verifies everything the page
-- (src/pages/admin/IncentiveAdmin.tsx) depends on, directly against the schema:
--   V1  the exact columns the page selects exist
--   V2  the page's main query (fetchIncentives, lines 57-66) returns its rows
--   V3  the users enrichment query (lines 76-79) resolves a name/email —
--       if this returns NULL full_name the page would render 'Unknown'
--   V4  the stats math (lines 95-100: sum(amount) + status counts) — must match
--       what the four stat cards would display
--   V5  the status-filter query (lines 62-64, 'pending' option) returns rows
--   V6  the RLS policies PostgREST applies to the page's Approve/Reject UPDATE
--       (lines 113-116) and its SELECT read
--   V7  RLS is actually enabled on the table
--
-- Test row in scope: 9aeb0aa0-289f-4505-852a-4c520637f28c (seeded 2026-12-02
-- 19:01:56Z via REST as the e2e professional: points/100/pending) — it is the
-- row the page would display. It is deleted by file 47 after this check.
--
-- READ-ONLY: every statement is a SELECT. Safe to run any time.
-- ============================================================================

-- V1: columns present (page reads: id, professional_id, incentive_type,
-- amount, status, referral_id, created_at)
SELECT '46-v1-columns' AS probe,
       string_agg(column_name, ', ' ORDER BY ordinal_position) AS columns
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'referral_incentives';
-- EXPECTED: includes id, referral_id, professional_id, incentive_type,
-- amount, status, approved_by, approved_at, paid_at, created_at.

-- V2: the page's main query, exactly as written (select * order by created_at desc)
SELECT '46-v2-page-query' AS probe,
       id, professional_id, incentive_type, amount, status, created_at
FROM public.referral_incentives
ORDER BY created_at DESC;
-- EXPECTED: 1 row — 9aeb0aa0-... / cd01ca31-... / points / 100 / pending.

-- V3: the enrichment query (users lookup by professional_id)
SELECT '46-v3-user-join' AS probe,
       u.id, u.full_name, u.email
FROM public.users u
WHERE u.id IN (SELECT DISTINCT professional_id FROM public.referral_incentives);
-- EXPECTED: 1 row for cd01ca31-... — full_name/email tell us whether the
-- table would show a real name or the 'Unknown' fallback (line 88).

-- V4: stats math, mirroring IncentiveAdmin.tsx:95-100 exactly
SELECT '46-v4-stats' AS probe,
       COALESCE(sum(amount), 0)::numeric AS total_points,
       count(*) FILTER (WHERE status = 'pending')  AS pending_count,
       count(*) FILTER (WHERE status = 'approved') AS approved_count,
       count(*) FILTER (WHERE status = 'rejected') AS rejected_count
FROM public.referral_incentives;
-- EXPECTED with the seeded row: 100 / 1 / 0 / 0 (the four stat cards).

-- V5: status filter ('Pending' dropdown option)
SELECT '46-v5-filter' AS probe, count(*) AS pending_rows
FROM public.referral_incentives
WHERE status = 'pending';
-- EXPECTED: 1.

-- V6: policies PostgREST applies to the page's read + Approve/Reject update
SELECT '46-v6-policies' AS probe,
       policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'referral_incentives';
-- EXPECTED: at least a SELECT policy and an UPDATE policy, roles showing which
-- roles they apply to. Paste whatever is there — the definitions are the proof.

-- V7: RLS enabled on the table
SELECT '46-v7-rls' AS probe,
       c.relname,
       c.relrowsecurity AS rls_enabled
FROM pg_class c
WHERE c.oid = 'public.referral_incentives'::regclass;
-- EXPECTED: rls_enabled = true.

-- WHAT THIS FILE CANNOT PROVE: the rendered page itself (React table, badges,
-- buttons). The data path + policies above are what every cell and button
-- consumes; the UI layer is covered by static review (build + eslint green).
