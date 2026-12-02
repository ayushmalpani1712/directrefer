-- ============================================================================
-- 40 CLEANUP — remove REST probe residue from the notifications table
-- ============================================================================
-- WHY: 2026-12-01 C8/C10 verification probes created 8 rows on the e2e test
-- account (824be535-b771-46ad-a04f-ec67033e6677). REST DELETE is a no-op on
-- this table (returns 200 with an empty array — no user DELETE path exists;
-- the app only ever updates `read`), so they must be removed in SQL.
--
-- Every row is matched by BOTH user_id AND an exact probe title — it can
-- never touch organic notifications, and titles are never reused by the app:
--   6 x '__enumprobe__'       (notification_type membership probes)
--   1 x '__pc1probe__'        (type column enum->text proof)
--   1 x 'C8 re-verification'  (notify_user positive-path proof, id
--                              16eea149-15d9-4e13-ab11-b42cce2b76f7)
-- IDEMPOTENT: second run deletes 0 rows.
--
-- Run 40-cleanup-probe-rows.sql, then 40-cleanup-probe-rows-postcheck.sql
-- and paste the full result.
-- ============================================================================

DELETE FROM public.notifications
WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
  AND title IN ('__enumprobe__', '__pc1probe__', 'C8 re-verification');

NOTIFY pgrst, 'reload schema';
