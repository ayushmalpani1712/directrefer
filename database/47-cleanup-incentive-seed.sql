-- ============================================================================
-- 47 CLEANUP — remove the IncentiveAdmin seed row (2026-12-02)
-- ============================================================================
-- WHY: file 46 verified the IncentiveAdmin data path against the schema. The
-- row it verified was seeded for that check and must not remain:
--   referral_incentives id 9aeb0aa0-289f-4505-852a-4c520637f28c
--   (created 2026-12-02T19:01:56.267554+00:00 via REST as the e2e
--   professional: points / 100 / pending, referral dc301e81-...)
--
-- NOT touched: the referral row itself, organic trust-score data, anything
-- else. The table must end at 0 rows (file 45 already cleared the C9 award).
--
-- GUARDS: exact id + exact created_at + exact referral/professional/amount, so
-- no organic row can match. No immutability rules exist on this table (it was
-- created by file 42; the state_history DO INSTEAD NOTHING rules do not apply
-- here — file 45 proved even those are absent live).
-- IDEMPOTENT: re-running deletes 0 rows (RAISE NOTICE shows the count).
--
-- Run 47; paste the NOTICE + the 2-row postcheck grid.
-- ============================================================================

DO $seed_cleanup$
DECLARE
  v_n integer;
BEGIN
  DELETE FROM public.referral_incentives
  WHERE id = '9aeb0aa0-289f-4505-852a-4c520637f28c'
    AND created_at = '2026-12-02T19:01:56.267554+00:00'
    AND referral_id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'
    AND professional_id = 'cd01ca31-cbc0-4aa6-b8d5-4f6a5d9d3139'
    AND incentive_type = 'points'
    AND amount = 100
    AND status = 'pending';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'referral_incentives: % row(s) deleted', v_n;
END
$seed_cleanup$;

NOTIFY pgrst, 'reload schema';

-- postcheck
SELECT '47-postcheck' AS probe,
       'referral_incentives rows (expect 0)' AS item,
       (SELECT count(*) FROM public.referral_incentives)::text AS value
UNION ALL
SELECT '47-postcheck',
       'seed row 9aeb0aa0 gone (expect 0)',
       (SELECT count(*) FROM public.referral_incentives
         WHERE id = '9aeb0aa0-289f-4505-852a-4c520637f28c')::text;
-- EXPECTED: 2 rows — 0 / 0.
