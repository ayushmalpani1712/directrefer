-- ============================================================================
-- 40 POSTCHECK — notifications probe residue removed
-- ============================================================================
-- READ-ONLY. Run after 40-cleanup-probe-rows.sql, paste the full result.
-- ============================================================================

-- PC1. no probe rows left anywhere
SELECT 'PC1' AS probe, id, user_id, type, title, created_at
FROM public.notifications
WHERE title IN ('__enumprobe__', '__pc1probe__', 'C8 re-verification')
   OR title LIKE '%probe%'
ORDER BY created_at;
-- EXPECT: no rows.

-- PC2. whole-table census (should be 0 organic rows too — the table had none
--      before the probes; anything remaining is listed in full for review)
SELECT 'PC2' AS probe, count(*) AS total_rows
FROM public.notifications;
-- EXPECT: 0.

-- PC3. schema still intact after cleanup (columns from 38 + 39 in place)
SELECT 'PC3' AS probe, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'notifications'
  AND column_name IN ('type', 'entity_type', 'entity_id')
ORDER BY column_name;
-- EXPECT: 3 rows — entity_type/text, entity_id/uuid, type/text.
