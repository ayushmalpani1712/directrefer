-- ============================================================================
-- 39 FIX — notifications.type: enum -> text  (audit C8, prerequisite #2)
-- ============================================================================
-- WHY (live evidence 2026-12-01, REST probes on the e2e accounts):
--   * notify_user() positive path -> 42804 "column \"type\" is of type
--     notification_type but expression is of type text"
--   * direct insert of type 'referral_submitted' -> 22P02 "invalid input value
--     for enum notification_type"
-- The live column is an enum notification_type accepting only: system,
-- message, referral_request, referral_accepted, referral_rejected, reminder.
--
-- WHY TEXT (repo-aligned), not ADD VALUE:
--   * v2-schema/schema.sql:765 defines `type TEXT NOT NULL` — the enum is
--     live-only drift (not even database/28-fix-live-schema-drift.sql knows
--     about it; 28 only covers notification_channel).
--   * The client sends dynamic values that can never be enumerated:
--     `referral_${status}` (src/context/AppContext.tsx:1241 -> referral_declined,
--     referral_under_review are NOT enum members today), plus
--     'referral_submitted' (:1361) and 'application_submitted' / 'referral_closed'
--     (:1423) — all 22P02 right now. Adding enum values fixes today's list and
--     breaks again on the next status the product adds.
--   * mapNotificationType (AppContext.tsx:32-47) has a default: 'system' — the
--     client already treats type as an open string.
--
-- SAFETY: 0 rows in the table (38 postcheck PC5), guarded + idempotent (skips
-- if already text), drops/restores any column default around the conversion,
-- touches no policy, no other column, leaves the now-unused enum type in place
-- (other columns may reference it). Ends with NOTIFY pgrst, 'reload schema'.
--
-- Run 39-notifications-type-text.sql, then 39-notifications-type-text-postcheck.sql
-- and paste the full result.
-- ============================================================================

DO $type_text$
DECLARE
  v_default text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name  = 'notifications'
      AND column_name = 'type'
      AND udt_name    = 'notification_type'
  ) THEN
    SELECT column_default INTO v_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name  = 'notifications'
      AND column_name = 'type';

    ALTER TABLE public.notifications ALTER COLUMN type DROP DEFAULT;

    ALTER TABLE public.notifications
      ALTER COLUMN type TYPE text USING type::text;

    IF v_default IS NOT NULL THEN
      -- restore as a plain text default (strip any ::notification_type cast)
      EXECUTE format(
        'ALTER TABLE public.notifications ALTER COLUMN type SET DEFAULT %s',
        regexp_replace(v_default, '::notification_type\b', '')
      );
      RAISE NOTICE 'notifications.type: converted enum -> text, default restored as %', v_default;
    ELSE
      RAISE NOTICE 'notifications.type: converted enum -> text (no default)';
    END IF;
  ELSE
    RAISE NOTICE 'notifications.type: already text (or column absent), skipped';
  END IF;
END
$type_text$;

NOTIFY pgrst, 'reload schema';
