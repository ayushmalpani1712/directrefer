-- ============================================================================
-- 41 CLEANUP — remove C8 browser-test residue  (accept-flow test 2026-12-01)
-- ============================================================================
-- WHY: the C8 browser verification flipped test referral
-- dc301e81-... 'accepted' -> 'pending' -> Accept (UI) -> 'accepted', which
-- restored the referral itself but created exactly two rows:
--   1. notifications row id 1c28a3aa-8a1e-49ab-9580-e19afc30bf9d
--      (title 'Referral Accepted', e2e student) — REST DELETE is a no-op on
--      this table, so it needs SQL (same reason as file 40).
--   2. state_history row id a8b08bb1-67e6-4b78-9ba0-dd1f42ed9450
--      (field=status, entity dc301e81..., created 2026-12-01T18:13:37Z).
--
-- state_history carries DO INSTEAD NOTHING rules (v2-schema/schema.sql:753) —
-- a plain DELETE would silently delete 0 rows. This file disables the delete
-- rule if present, deletes by EXACT id, and re-enables it — guarded and
-- idempotent, matching the file-21/31 handling of these rules.
--
-- Both deletes match on primary-key ids only: organic data cannot be hit.
--
-- Run 41-cleanup-c8-test-rows.sql, then 41-cleanup-c8-test-rows-postcheck.sql
-- and paste the full result.
-- ============================================================================

DO $c8_cleanup$
DECLARE
  v_has_rule boolean;
  v_n1 integer;
  v_n2 integer;
BEGIN
  -- 1. notifications row (plain DELETE; no rule on this table)
  DELETE FROM public.notifications
  WHERE id = '1c28a3aa-8a1e-49ab-9580-e19afc30bf9d';
  GET DIAGNOSTICS v_n1 = ROW_COUNT;
  RAISE NOTICE 'notifications: % row(s) deleted', v_n1;

  -- 2. state_history row — disable the DO INSTEAD NOTHING delete rule first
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
  WHERE id = 'a8b08bb1-67e6-4b78-9ba0-dd1f42ed9450';
  GET DIAGNOSTICS v_n2 = ROW_COUNT;
  RAISE NOTICE 'state_history: % row(s) deleted (rule was %)', v_n2,
    CASE WHEN v_has_rule THEN 'disabled' ELSE 'absent' END;

  IF v_has_rule THEN
    ALTER TABLE public.state_history ENABLE RULE state_history_no_delete;
  END IF;
END
$c8_cleanup$;

NOTIFY pgrst, 'reload schema';
