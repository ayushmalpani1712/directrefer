-- ============================================================================
-- 45 CLEANUP — remove C9 browser-test residue (accept-flow test 2026-12-02)
-- ============================================================================
-- WHY: the C9 browser verification (single Accept click as the e2e professional
-- at 2026-12-02T18:49:05Z) restored the test referral to its original
-- 'accepted' state AND created exactly four rows:
--   1. referral_incentives id f49a2b50-a434-4158-8480-816d2cefd2c1
--      (the C9 auto-award: points/100/pending — the row that PROVED C9 works;
--      it must go so the table ends at 0 rows, no test data)
--   2. trust_score_adjustments id 24d61e88-82a9-4e5a-82fa-d4de0802e208
--      (+2 'Referral accepted' from the behavior-score path)
--   3. state_history id 8a079b94-9f32-4745-b949-e285ce80d5d1
--      (referral requested -> accepted audit row; note: recorded despite the
--      pre-existing 'Invalid transition' console warning — the validator warns
--      but still inserts, state-history.ts:38-40)
--   4. notifications id e00744cd-10e9-4d42-9cfb-4a9893e35d58
--      ('Referral Accepted' to the e2e student)
--
-- NOT touched, by design:
--   * the organic trust_score_adjustments row 4058fe6d-... (2026-11-29)
--   * the referral row itself (it ends where it started: status 'accepted')
--   * screening_attempts — none were created (the professional's read was
--     403 by pre-existing RLS; screening is optional in the accept flow)
--
-- state_history carries DO INSTEAD NOTHING rules (v2-schema/schema.sql:753) —
-- a plain DELETE silently deletes 0 rows. This file disables the delete rule
-- if present, deletes, re-enables it — same guarded pattern as files 21/31/41.
--
-- Every DELETE is triple-guarded (exact id + exact created_at + exact
-- semantic column), so organic data cannot be hit. IDEMPOTENT: re-running
-- deletes 0 rows of each (RAISE NOTICEs show the counts).
--
-- Run 45-cleanup-c9-test-rows.sql; the last statement is the postcheck grid.
-- Paste the NOTICE lines + the grid.
-- ============================================================================

DO $c9_cleanup$
DECLARE
  v_has_rule boolean;
  v_n integer;
BEGIN
  -- 1. the C9 award row (table must end at 0 rows)
  DELETE FROM public.referral_incentives
  WHERE id = 'f49a2b50-a434-4158-8480-816d2cefd2c1'
    AND created_at = '2026-12-02T18:49:05.908332+00:00'
    AND referral_id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'
    AND professional_id = 'cd01ca31-cbc0-4aa6-b8d5-4f6a5d9d3139'
    AND amount = 100;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'referral_incentives: % row(s) deleted', v_n;

  -- 2. behavior-score +2 row (organic 2026-11-29 row cannot match these guards)
  DELETE FROM public.trust_score_adjustments
  WHERE id = '24d61e88-82a9-4e5a-82fa-d4de0802e208'
    AND created_at = '2026-12-02T18:49:05.905334+00:00'
    AND adjustment = 2
    AND reason = 'Referral accepted'
    AND category = 'referral_response';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'trust_score_adjustments: % row(s) deleted (organic row untouched)', v_n;

  -- 3. notification to the e2e student (no rule on this table)
  DELETE FROM public.notifications
  WHERE id = 'e00744cd-10e9-4d42-9cfb-4a9893e35d58'
    AND created_at = '2026-12-02T18:49:05.905231+00:00'
    AND entity_type = 'referral'
    AND entity_id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'
    AND type = 'referral_accepted';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'notifications: % row(s) deleted', v_n;

  -- 4. state_history — disable the DO INSTEAD NOTHING delete rule first
  SELECT EXISTS (
    SELECT 1 FROM pg_rules
    WHERE schemaname = 'public'
      AND tablename = 'state_history'
      AND rulename = 'state_history_no_delete'
  ) INTO v_has_rule;

  IF v_has_rule THEN
    ALTER TABLE public.state_history DISABLE RULE state_history_no_delete;
  END IF;

  DELETE FROM public.state_history
  WHERE id = '8a079b94-9f32-4745-b949-e285ce80d5d1'
    AND created_at = '2026-12-02T18:49:05.905108+00:00'
    AND entity_type = 'referral'
    AND entity_id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'
    AND old_value = 'requested'
    AND new_value = 'accepted';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'state_history: % row(s) deleted (rule was %)', v_n,
    CASE WHEN v_has_rule THEN 'disabled' ELSE 'absent' END;

  IF v_has_rule THEN
    ALTER TABLE public.state_history ENABLE RULE state_history_no_delete;
  END IF;
END
$c9_cleanup$;

NOTIFY pgrst, 'reload schema';

-- postcheck (last statement = the grid the editor shows)
SELECT '45-postcheck' AS probe, 'referral_incentives rows (expect 0)' AS item,
       (SELECT count(*) FROM public.referral_incentives)::text AS value
UNION ALL
SELECT '45-postcheck', 'trust_score_adjustments rows (expect 1 = organic)',
       (SELECT count(*) FROM public.trust_score_adjustments)::text
UNION ALL
SELECT '45-postcheck', 'organic tsa row 4058fe6d still present (expect true)',
       (SELECT (count(*) = 1)::text FROM public.trust_score_adjustments
         WHERE id = '4058fe6d-8a2a-466e-95fb-30a0d964a4d9')
UNION ALL
SELECT '45-postcheck', 'C9 state_history row gone (expect 0)',
       (SELECT count(*) FROM public.state_history
         WHERE id = '8a079b94-9f32-4745-b949-e285ce80d5d1')::text
UNION ALL
SELECT '45-postcheck', 'C9 notification gone (expect 0)',
       (SELECT count(*) FROM public.notifications
         WHERE id = 'e00744cd-10e9-4d42-9cfb-4a9893e35d58')::text
UNION ALL
SELECT '45-postcheck', 'referral dc301e81 status (expect accepted, untouched)',
       (SELECT status::text FROM public.referrals
         WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd')
UNION ALL
SELECT '45-postcheck', 'state_history delete rule re-enabled (expect true)',
       (SELECT (count(*) = 1)::text FROM pg_rules
         WHERE schemaname = 'public' AND tablename = 'state_history'
           AND rulename = 'state_history_no_delete');
-- EXPECTED: 7 rows — 0 / 1 / true / 0 / 0 / accepted / true.
