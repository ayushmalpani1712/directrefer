-- ============================================================================
-- 34-drop-redundant-insert-policy.sql — C5 cleanup (table side)
-- ============================================================================
-- Why this exists: 33-state-history-insert-fix.sql step 2 used
-- polcmd = 'i' in its catalog guard, but PostgreSQL's pg_policy.polcmd byte
-- for INSERT is 'a' ('r'=SELECT, 'a'=INSERT, 'w'=UPDATE, 'd'=DELETE,
-- '*'=ALL). The guard therefore reported "no INSERT policy" (wrong —
-- state_history_insert_scoped existed) and created the redundant policy
-- "State history insert" on the 2026-11-30 run.
--
-- Why dropping it is safe (impact assessment):
--   * RLS policies for the same command are OR-ed. The redundant policy
--     (TO authenticated: changed_by = auth.uid() OR changed_by IS NULL)
--     is a strict SUBSET of the pre-existing state_history_insert_scoped
--     (TO PUBLIC: same own-or-null check PLUS an admin clause). Removing
--     it changes effective permissions for NO role — authenticated keeps
--     the wider scoped policy, anon's pre-existing coverage is untouched.
--   * The 2026-11-30 preflight recorded the baseline as EXACTLY TWO
--     policies; this restores that baseline.
--   * The guard in 33-state-history-insert-fix.sql is corrected to
--     polcmd = 'a', so future runs skip step 2 as designed (idempotent).
--
-- Guarded + idempotent: drops ONLY a policy with this exact name AND
-- INSERT command on state_history. Nothing else is touched; no data read
-- or written.
-- Run order: this file -> 33-state-history-postcheck.sql (paste grid).
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1
               FROM pg_policy
              WHERE polrelid = 'public.state_history'::regclass
                AND polname  = 'State history insert'
                AND polcmd   = 'a')
  THEN
    EXECUTE 'DROP POLICY "State history insert" ON public.state_history';
    RAISE NOTICE 'dropped redundant INSERT policy "State history insert" on state_history';
  ELSE
    RAISE NOTICE 'nothing to drop — "State history insert" absent (already clean)';
  END IF;
END $$;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
