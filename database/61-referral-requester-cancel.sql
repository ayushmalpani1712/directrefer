-- ============================================================================
-- 61 REFERRAL CANCEL — let the REQUESTER update their own referral (BUG-010)
-- ============================================================================
-- WHY: "Cancel" on /job-seeker/referrals silently no-ops. The referrals table
-- has an UPDATE policy for the professional/admin only
-- ("Referrals update by professional", v2-schema/schema.sql:1154; live DB has
-- the equivalent), so a requester's UPDATE is filtered by RLS to 0 rows.
-- PostgREST reports that as HTTP 200 with [] — NOT an error — which the app
-- read as success (db.ts cancelReferral returned !error; AppContext only
-- rolled back on promise rejection; MyReferrals toasted unconditionally).
-- PROOF (2026-12-14, bug010-probe): student JWT PATCH
--   /rest/v1/referrals?id=eq.<own row> -> 200 [], rowsReturned=0, row
--   unchanged; in-app Cancel -> toast "Request cancelled", DB row still
--   status=pending after reload (e2e repro: referral-cancel.spec.ts).
--
-- VALUE: two-part fix — the client half is already in src (0-row detection +
-- rollback + truthful toasts: db.ts cancelReferral, AppContext.cancelReferral,
-- MyReferrals.tsx). This file is the DB half: a least-privilege UPDATE policy
-- for the requester, plus guarded enum-value insurance for what the app writes.
--
-- WHAT IT FIXES: Cancel (BUG-010) and the sibling "Applied" button
-- (MyReferrals.tsx -> updateApplicationStatus('application_submitted')), which
-- was RLS-blocked by the same gap.
--
-- SECURITY / GUARDS:
--   * Rows: requester can update ONLY their own rows (requester_id = auth.uid());
--     professionals keep their existing policy; admins unchanged.
--   * Columns of consequence: WITH CHECK limits the NEW status to
--     pending/requested/un-cancel, expired/cancel, application_submitted/marked
--     applied — the requester canNOT set accepted, referral_submitted,
--     declined/rejected or any professional-side decision on their own row.
--   * status::text (not bare enum literals) so the file runs against BOTH the
--     live v1-shape enum ('pending', ...) and the v2 target enum
--     ('requested', ...) without 22P02, and so it is safe even if the DO block
--     above added a value in the same transaction.
--   * pipeline_stage/progress are display-only and ride along; status is the
--     security-bearing column and is the one constrained.
--   * Touches ONLY public.referrals policies (+ enum values that are missing).
--
-- IDEMPOTENT: re-run = no-op (guarded DO block + DROP POLICY IF EXISTS).
-- RUN: psql -f database/61-referral-requester-cancel.sql  (or paste into the
-- Supabase SQL editor), then run P4 postcheck and paste the output.
-- ============================================================================

-- P1 — read-only probe: live enum values (proof of what exists today)
SELECT '61-enum' AS probe,
       string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS referral_status_values
FROM pg_enum e
JOIN pg_type t ON t.oid = e.enumtypid
WHERE t.typname = 'referral_status';

-- P2 — ensure the values the app writes exist (skip silently if the live
-- column drifted to TEXT or the type is absent — see 27-fix-live-schema-drift)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'referral_status' AND n.nspname = 'public'
  ) AND EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'referral_status'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'referral_status' AND e.enumlabel = 'expired'
    ) THEN
      ALTER TYPE public.referral_status ADD VALUE 'expired';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'referral_status' AND e.enumlabel = 'application_submitted'
    ) THEN
      ALTER TYPE public.referral_status ADD VALUE 'application_submitted';
    END IF;
  END IF;
END $$;

-- P3 — the requester UPDATE policy (least privilege)
DROP POLICY IF EXISTS "Referrals cancel by requester" ON public.referrals;

CREATE POLICY "Referrals cancel by requester" ON public.referrals
  FOR UPDATE TO authenticated
  USING (requester_id = auth.uid())
  WITH CHECK (
    requester_id = auth.uid()
    AND status::text IN ('pending', 'requested', 'expired', 'application_submitted')
  );

-- P4 — postcheck: expect the new row plus the pre-existing professional one
SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'referrals'
ORDER BY policyname;
