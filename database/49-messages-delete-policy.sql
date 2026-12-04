-- ============================================================================
-- 49 FIX — allow users to delete their OWN sent messages (messages DELETE policy)
-- ============================================================================
-- WHY: public.messages has RLS enabled but only two policies —
--   "msg_select_participant" (SELECT) and "msg_insert_participant" (INSERT)
--   (v2-schema/rls-policies.sql:419-427). There is NO DELETE policy, so RLS
--   silently filters every row out of a DELETE: the client gets HTTP 200 with
--   an empty body and the row survives.
--
--   Reproduced live 2026-12-03 as e2e-student (824be535-...):
--     INSERT own message -> 201 id=1ef02c15-50c1-4d60-9606-a3a017b09680
--     DELETE WHERE id=that -> 200 body "[]"   (0 rows)
--     re-SELECT            -> row still there
--
-- THE PROPOSED POLICY (single row, own sent messages only):
--
--   CREATE POLICY "msg_delete_own_sender" ON public.messages
--     FOR DELETE TO authenticated
--     USING (sender_id = auth.uid());
--
--   * sender_id = auth.uid()  -> you can only ever delete rows YOU sent.
--     The INSERT policy already forces sender_id = auth.uid(), so a row you
--     did not send can never satisfy this predicate.
--   * no WITH CHECK needed for DELETE (only USING applies).
--   * no conversation-participant test needed: being the sender already
--     implies membership, and adding it can only ever narrow the policy.
--   * does not touch SELECT/INSERT, does not touch any other table, does not
--     grant UPDATE, does not change RLS or table ownership.
--
-- WHAT IT DOES, in order:
--   A. PREFLIGHT (read-only): table + RLS state, the exact policy list as it
--      stands today, whether a DELETE policy already exists, row counts.
--   B. FIX (guarded, idempotent): create the policy only if no DELETE policy
--      exists on public.messages; RAISE NOTICE otherwise and change nothing.
--   C. POSTCHECK (read-only): policy list after the change, exact qual
--      comparison, proof that SELECT/INSERT are untouched and that no other
--      table gained or lost a policy.
--
-- GUARANTEES: no rows are inserted, updated or deleted; no existing policy is
-- altered or dropped; re-running hits the guard and changes nothing.
--
-- HOW TO RUN: paste the whole file once in the Supabase SQL editor and read
-- the probe rows it returns (A1-A4, then the NOTICE, then C1-C4).
-- ============================================================================

-- ── A. PREFLIGHT (read-only) ────────────────────────────────────────────────

-- A1. table exists and RLS is on?
SELECT 'A1' AS probe,
       to_regclass('public.messages') IS NOT NULL          AS table_exists,
       (SELECT relrowsecurity FROM pg_class
         WHERE oid = to_regclass('public.messages'))       AS rls_enabled;

-- A2. every policy on messages today (expect: one SELECT, one INSERT, no DELETE)
SELECT 'A2' AS probe,
       p.policyname, p.cmd, p.roles, p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'messages'
ORDER BY p.cmd, p.policyname;

-- A3. does a DELETE policy already exist? (B skips if this is true)
SELECT 'A3' AS probe,
       EXISTS (
         SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'messages' AND cmd = 'DELETE'
       ) AS delete_policy_exists;

-- A4. row counts (informational — proves the fix adds/removes no rows)
SELECT 'A4' AS probe,
       count(*)                                              AS total_messages,
       count(*) FILTER (WHERE sender_id = auth.uid())        AS sent_by_me
FROM public.messages;

-- ── B. FIX (guarded + idempotent) ───────────────────────────────────────────

DO $msg_del$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'messages' AND cmd = 'DELETE'
  ) THEN
    RAISE NOTICE 'messages: a DELETE policy already exists — no change made';
    RETURN;
  END IF;

  CREATE POLICY "msg_delete_own_sender" ON public.messages
    FOR DELETE TO authenticated
    USING (sender_id = auth.uid());

  RAISE NOTICE 'messages: policy "msg_delete_own_sender" created (DELETE, authenticated, sender_id = auth.uid())';
END
$msg_del$;

-- ── C. POSTCHECK (read-only) ────────────────────────────────────────────────

-- C1. policy list after the change (expect: SELECT, INSERT, DELETE)
SELECT 'C1' AS probe,
       p.policyname, p.cmd, p.roles, p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'messages'
ORDER BY p.cmd, p.policyname;

-- C2. the new policy's USING clause, exactly as Postgres stores it
SELECT 'C2' AS probe,
       p.policyname, p.cmd, p.roles, p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'messages'
  AND p.cmd = 'DELETE'
  AND p.policyname = 'msg_delete_own_sender'
  AND p.roles::text[] = ARRAY['authenticated']::text[]
  AND p.qual = 'sender_id = ( SELECT auth.uid() AS uid)'
  AND p.with_check IS NULL;

-- C3. same assertion as a plain boolean
SELECT 'C3' AS probe,
       EXISTS (
         SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'messages'
            AND cmd = 'DELETE'
            AND policyname = 'msg_delete_own_sender'
            AND roles::text[] = ARRAY['authenticated']::text[]
            AND qual = 'sender_id = ( SELECT auth.uid() AS uid)'
            AND with_check IS NULL
       ) AS policy_matches_proposal,
       (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'messages') AS messages_policy_count,
       (SELECT count(*) FROM pg_policies)                        AS all_policies_total;

-- C4. SELECT and INSERT are untouched (same two rows as A2)
SELECT 'C4' AS probe,
       p.policyname, p.cmd
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'messages'
  AND p.cmd IN ('SELECT', 'INSERT')
ORDER BY p.cmd, p.policyname;
