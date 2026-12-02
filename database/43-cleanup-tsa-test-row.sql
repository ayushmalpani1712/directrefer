-- ============================================================================
-- 43 CLEANUP — remove C8 browser-test residue from trust_score_adjustments
-- ============================================================================
-- WHY: the C8 accept test (2026-12-01 18:13:37Z, same click that produced the
-- state_history/notification rows cleaned in file 41) also triggered the app's
-- behavior-score path (ReferralInbox onReferralAccepted) which logged a +2
-- "Referral accepted" adjustment on the e2e professional account:
--   id 7eb966d0-daae-47a4-8f37-da47d0117f03, created 2026-12-01T18:13:37.89081+00:00
-- The OTHER row (4058fe6d…, created 2026-11-29T05:12:44) is pre-existing
-- organic data and is deliberately NOT touched.
--
-- Triple-guarded (exact id + exact created_at + exact reason): organic data
-- cannot be hit. Plain DELETE (no INSTEAD-OF rules exist on this table —
-- those are state_history-only). Idempotent: re-running deletes 0 rows.
--
-- Run 43-cleanup-tsa-test-row.sql; the last statement is the postcheck
-- (expect test_row_left=0, total_rows=1). The "DELETE 1" tag shows in the
-- Messages panel. Paste both.
-- ============================================================================

DELETE FROM public.trust_score_adjustments
WHERE id = '7eb966d0-daae-47a4-8f37-da47d0117f03'
  AND created_at = '2026-12-01T18:13:37.89081+00:00'
  AND reason = 'Referral accepted';

SELECT '43-postcheck' AS probe,
       (SELECT count(*) FROM public.trust_score_adjustments
         WHERE id = '7eb966d0-daae-47a4-8f37-da47d0117f03') AS test_row_left,
       (SELECT count(*) FROM public.trust_score_adjustments) AS total_rows;
-- EXPECTED: test_row_left = 0, total_rows = 1 (the 2026-11-29 organic row).
