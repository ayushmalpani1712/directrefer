-- ============================================================================
-- 33-state-history-insert-fix.sql — C5 (table side)
-- ============================================================================
-- Decision: change the TABLE, not the client.
--   * The client already writes exactly the repo columns (v2-schema/schema.sql
--     and migrate-v1-to-v2.sql both define entity_type/entity_id/field/
--     old_value/new_value/changed_by/reason/metadata; `to_state` is only a
--     PARAMETER name in state-history.ts mapped to new_value). Changing the
--     client to write `to_state` would hard-code a column that exists in NO
--     repo definition and would break on any repo-faithful database.
--   * Preflight (2026-11-30) proved the live blockers precisely:
--       - to_state is NOT NULL with NO default -> every client insert (which
--         never sends to_state) fails with 23502. from_state is already
--         nullable. This is the ONLY actual blocker.
--       - An INSERT policy already exists (state_history_insert_scoped:
--         changed_by IS NULL OR changed_by = auth.uid() OR admin) and the
--         INSERT grant already exists -> step 3 skips (grant present).
--         RUN NOTE (2026-11-30): step 2's guard used polcmd = 'i', but
--         PostgreSQL's INSERT byte is 'a' — the guard misfired and created
--         the redundant subset policy "State history insert".
--         34-drop-redundant-insert-policy.sql removes it (permission-
--         neutral), and the guard below is corrected to 'a' so future runs
--         skip step 2 as designed.
--     Both are table-side facts the client cannot fix without lying about
--     its own schema.
--   * Nothing here is destructive: no DROP COLUMN, no data touched.
--     DROP NOT NULL only relaxes a constraint on the drifted columns so the
--     client's real payload (which never includes them) can insert.
--
-- Every step is catalog-guarded and idempotent — safe to re-run.
-- Run order: 33-state-history-preflight.sql (paste results) -> this file
--            -> 33-state-history-postcheck.sql (paste results).
-- ============================================================================

-- 1. Relax NOT NULL on the out-of-band to_state/from_state columns so an
--    insert that does not supply them (i.e. every client insert) succeeds.
--    Skipped automatically when the column does not exist or is already
--    nullable. No data is modified.
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT column_name
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'state_history'
       AND column_name IN ('to_state', 'from_state')
       AND is_nullable  = 'NO'
  LOOP
    EXECUTE format('ALTER TABLE public.state_history ALTER COLUMN %I DROP NOT NULL', c.column_name);
    RAISE NOTICE 'state_history.% relaxed to nullable (was NOT NULL)', c.column_name;
  END LOOP;
END $$;

-- 2. INSERT policy for authenticated — only when RLS is ON and no INSERT
--    policy exists yet. Attribution is forced to the caller (changed_by must
--    be their own uid or NULL), so users cannot forge transitions attributed
--    to someone else. SELECT policy (repo "State history visible") untouched;
--    nothing existing is dropped or loosened.
DO $$
BEGIN
  IF EXISTS (SELECT 1
               FROM pg_class
              WHERE oid = 'public.state_history'::regclass
                AND relrowsecurity)
     AND NOT EXISTS (SELECT 1
                       FROM pg_policy
                      WHERE polrelid = 'public.state_history'::regclass
                        AND polcmd   = 'a')
  THEN
    EXECUTE $p$
      CREATE POLICY "State history insert"
        ON public.state_history
        FOR INSERT
        TO authenticated
        WITH CHECK (changed_by = auth.uid() OR changed_by IS NULL)
    $p$;
    RAISE NOTICE 'created INSERT policy "State history insert" on state_history';
  END IF;
END $$;

-- 3. Table-level INSERT grant for authenticated — only if missing.
DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.state_history', 'INSERT') THEN
    GRANT INSERT ON TABLE public.state_history TO authenticated;
    RAISE NOTICE 'granted INSERT on state_history to authenticated';
  END IF;
END $$;

-- 4. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
