-- ============================================================================
-- 41 POSTCHECK — C8 test residue removed, rules restored
-- ============================================================================
-- READ-ONLY. Run after 41-cleanup-c8-test-rows.sql, paste the full result.
-- ============================================================================

-- PC1. both test rows are gone
SELECT 'PC1' AS probe, 'notifications' AS tbl, id::text AS id, title AS detail
FROM public.notifications
WHERE id = '1c28a3aa-8a1e-49ab-9580-e19afc30bf9d'
   OR title IN ('__enumprobe__', '__pc1probe__', 'C8 re-verification', 'Referral Accepted', 'policy probe')
UNION ALL
SELECT 'PC1', 'state_history', id::text, field
FROM public.state_history
WHERE id = 'a8b08bb1-67e6-4b78-9ba0-dd1f42ed9450';
-- EXPECT: no rows.

-- PC2. notifications census (any organic row listed in full for review)
SELECT 'PC2' AS probe, count(*) AS total_rows
FROM public.notifications;
-- EXPECT: 0.

-- PC3. state_history delete rule re-ENABLED after the cleanup
--      (ev_enabled: 'O' = enabled, 'D' = disabled; rules live in pg_rewrite)
SELECT 'PC3' AS probe,
       r.rulename,
       r.ev_enabled,
       CASE WHEN r.ev_enabled = 'O' THEN 'ENABLED' ELSE 'DISABLED' END AS state
FROM pg_rewrite r
JOIN pg_class c ON c.oid = r.ev_class
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'state_history'
  AND r.rulename = 'state_history_no_delete';
-- EXPECT: 1 row, ev_enabled = 'O'. 'D' = the disable was not rolled back —
--         re-run the guarded block in 41-cleanup-c8-test-rows.sql (idempotent).

-- PC4. the test referral is back in its original state
SELECT 'PC4' AS probe, id, status, progress
FROM public.referrals
WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd';
-- EXPECT: status = 'accepted' (the value it had before the test).

-- PC5. schema fixes from 38/39 still in place
SELECT 'PC5' AS probe, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'notifications'
  AND column_name IN ('type', 'entity_type', 'entity_id')
ORDER BY column_name;
-- EXPECT: 3 rows — entity_id/uuid, entity_type/text, type/text.
