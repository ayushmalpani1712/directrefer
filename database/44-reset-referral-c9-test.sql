-- ============================================================================
-- 44 RESET — put the e2e referral back to pending for the C9 accept test
-- ============================================================================
-- WHY: C9 (auto-award on acceptance) must be verified in the browser: accept as
-- the e2e professional and confirm a referral_incentives row appears. The only
-- e2e referral (dc301e81-55c9-48d9-87b2-95d7741e14dd) is currently 'accepted'
-- from the C8 test, and the Accept button only renders for UI status
-- 'requested'/'under_review' (ReferralInbox.tsx:219).
--
-- VALUE: status = 'pending' (NOT 'requested'). First attempt with 'requested'
-- failed 22P02 — the LIVE referral_status enum is the v1 shape ('pending', ...),
-- while v2-schema/schema.sql:19 shows the future target enum ('requested', ...).
-- The app itself maps DB 'pending' <-> UI 'requested' on both write
-- (AppContext.tsx:1231) and read (db.ts:132 mapReferralStatus), so 'pending'
-- restores exactly the pre-accept state the UI expects. The enum probe below
-- prints the live values as proof.
--
-- GUARDS: touches ONLY that exact id, only if currently 'accepted', only for
-- the known e2e requester/professional pair, only when not soft-deleted.
-- Nothing else in the row changes (pipeline_stage/progress stay 'accepted'/75 —
-- the accept flow rewrites them to the same values, so the row ends the test
-- exactly where it starts).
-- IDEMPOTENT: re-running after the test does UPDATE 0 (status is 'accepted').
--
-- Run it; expect the enum row, UPDATE 1 (or 0 if re-run), and the postcheck
-- row showing status='pending'. Paste all three.
-- ============================================================================

-- 1. read-only: live enum values (proof of what 'pending' means here)
SELECT '44-enum' AS probe,
       string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS referral_status_values
FROM pg_enum e
JOIN pg_type t ON t.oid = e.enumtypid
WHERE t.typname = 'referral_status';

-- 2. guarded reset
UPDATE public.referrals
SET status = 'pending'
WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'
  AND status = 'accepted'
  AND requester_id = '824be535-b771-46ad-a04f-ec67033e6677'
  AND professional_id = 'cd01ca31-cbc0-4aa6-b8d5-4f6a5d9d3139'
  AND deleted_at IS NULL;

-- 3. postcheck
SELECT '44-postcheck' AS probe,
       id, status, pipeline_stage, progress, updated_at
FROM public.referrals
WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd';
-- EXPECTED: status = 'pending' (pipeline_stage/progress unchanged).
-- NOTE: no accepted_at column — the LIVE referrals table lacks several
-- v2-schema columns (accepted_at, ...); the app never writes them either.
-- If the UPDATE ever fails 22P02 again, send back the 44-enum row.
