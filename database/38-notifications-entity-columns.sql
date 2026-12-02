-- ============================================================================
-- 38 FIX — notifications.entity_type / entity_id  (audit C8, prerequisite)
-- ============================================================================
-- WHY (live evidence 2026-12-01, REST probes on the e2e accounts):
--   * SELECT id,entity_type,entity_id FROM notifications
--       -> 42703 "column notifications.entity_type does not exist"
--   * POST /rest/v1/notifications body containing entity_id
--       -> PGRST204 "Could not find the 'entity_id' column of 'notifications'
--          in the schema cache"
--   * notify_user() positive path (rpc, professional -> student on referral
--     dc301e81-...) -> 42703 "column entity_type of relation notifications
--     does not exist"
-- The repo schema defines both columns (v2-schema/schema.sql:773-774) and the
-- guarded migration that adds them exists (v2-schema/migrate-v1-to-v2.sql:
-- 132-133) but was never applied to this database.
--
-- IMPACT: the function body always lists (entity_type, entity_id) in its
-- INSERT, so EVERY notify_user() call 42703s — including calls that pass NULL
-- for both. That is all four C8 call sites (src/context/AppContext.tsx:1161,
-- 1239, 1359, 1428 — each passing entityType 'referral') plus
-- src/lib/v2/api.ts:176 notifyStateChange, all of which route through
-- notifyUser (src/lib/notifications.ts:233-248). Until this fix runs, no
-- notification the app tries to create via the rpc ever lands.
--
-- ADDITIVE + GUARDED: nullable columns, no defaults to rewrite, no policy
-- touched, no rows rewritten. Idempotent (IF NOT EXISTS). Ends with
-- NOTIFY pgrst, 'reload schema' so PostgREST re-reads the schema cache.
--
-- NOT run automatically — execute in the SQL editor, then run
-- 38-notifications-entity-postcheck.sql and paste the full result.
-- ============================================================================

DO $entity_cols$
DECLARE
  c     RECORD;
  v_ddl text;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('entity_type', 'text'),
      ('entity_id',   'uuid')
    ) AS t(col, typ)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name   = 'notifications'
        AND column_name  = c.col
    ) THEN
      v_ddl := format('ALTER TABLE public.notifications ADD COLUMN %I %s', c.col, c.typ);
      EXECUTE v_ddl;
      RAISE NOTICE 'notifications: added column %.%', 'notifications', c.col;
    ELSE
      RAISE NOTICE 'notifications: column %.% already present, skipped', 'notifications', c.col;
    END IF;
  END LOOP;
END
$entity_cols$;

NOTIFY pgrst, 'reload schema';
