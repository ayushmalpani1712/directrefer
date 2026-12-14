-- ============================================================================
-- 69 PUSH SUBSCRIPTIONS — one row per device that opted in to push
-- ============================================================================
-- WHY: Settings > Notifications > "Push notifications on this device" saves the
-- browser's push subscription here (src/lib/push.ts). api/push.js reads it with
-- the service role and sends a push for each new row in notifications.
-- SAFETY: new table only. Users can read, add and delete only their own rows.
-- UPDATE is limited to own rows: the app upserts on endpoint when a device re-subscribes.
-- APPLY: staging first. Do not apply to production without owner approval.
-- ROLLBACK: database/rollback/69-push-subscriptions.sql
--
-- AFTER APPLYING, create the webhook (Supabase Dashboard > Database > Webhooks):
--   Name: push-on-notification   Table: public.notifications   Events: INSERT
--   Type: HTTP Request   Method: POST
--   URL: https://<your-domain>/api/push/send
--   Header: Authorization: Bearer <PUSH_WEBHOOK_SECRET>   (same value as in Vercel)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint    text NOT NULL UNIQUE CHECK (endpoint ~ '^https://'),
  p256dh      text NOT NULL,
  auth        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_id_idx ON public.push_subscriptions (user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Push: read own" ON public.push_subscriptions;
CREATE POLICY "Push: read own" ON public.push_subscriptions
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Push: add own" ON public.push_subscriptions;
CREATE POLICY "Push: add own" ON public.push_subscriptions
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Push: update own" ON public.push_subscriptions;
CREATE POLICY "Push: update own" ON public.push_subscriptions
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Push: delete own" ON public.push_subscriptions;
CREATE POLICY "Push: delete own" ON public.push_subscriptions
  FOR DELETE TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.push_subscriptions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;

COMMIT;

-- VERIFY (as a signed-in test user on staging):
--   insert a row for yourself  -> ok
--   insert a row for another user_id -> "new row violates row-level security policy"
--   select * -> only your rows
