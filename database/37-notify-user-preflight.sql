-- ============================================================================
-- 37 PREFLIGHT — notify_user() SECURITY DEFINER helper  (audit C8)
-- ============================================================================
-- WHY: cross-user notifications INSERTs are blocked by RLS — reproduced live
-- 2026-12-01 (authenticated professional inserting a notification for the
-- student in referral dc301e81-...):
--   POST /rest/v1/notifications -> 403
--   {"code":"42501","message":"new row violates row-level security policy for
--    table \"notifications\""}
-- The insert policy stays exactly as it is (own rows only) — we do NOT loosen
-- it. Instead the app calls a SECURITY DEFINER function that only permits the
-- cases the app needs: self, or cross-user where BOTH parties belong to the
-- referral being notified about.
--
-- READ-ONLY. Run in SQL editor, paste the full result.
-- Run order: 37-preflight -> (paste) -> 37-function -> 37-postcheck
-- ============================================================================

-- P1. live notifications shape (the INSERT uses user_id, type, title,
--     description, entity_type, entity_id — all four optional-path columns
--     must exist or the function body must be adjusted first)
SELECT 'P1' AS probe, column_name, data_type, is_nullable, COALESCE(column_default, '<none>') AS column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY ordinal_position;
-- EXPECT: user_id/type/title NOT NULL, description + entity_type + entity_id
--         present (entity_type TEXT, entity_id UUID).

-- P2. CURRENT notification policies — THE BEFORE SNAPSHOT. After the fix this
--     result must be byte-identical (no policy added, dropped or widened).
SELECT 'P2' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
ORDER BY policyname;
-- EXPECT: own-row policies only; the INSERT policy TO authenticated with
--         WITH CHECK (user_id = auth.uid()). No anon, no public.

-- P3. function must not exist yet
SELECT 'P3' AS probe, to_regprocedure('public.notify_user(uuid,text,text,text,text,text)') AS fn;
-- EXPECT: null.

-- P4. referrals columns the party check reads
SELECT 'P4' AS probe, column_name, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'referrals'
  AND column_name IN ('requester_id', 'professional_id')
ORDER BY column_name;
-- EXPECT: 2 rows, both is_nullable = 'NO'.

-- P5. anonymous role today: no INSERT route to notifications
SELECT 'P5' AS probe, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
  AND (roles @> ARRAY['anon']::name[] OR cmd = 'INSERT');
-- EXPECT: exactly the one INSERT policy, roles = {authenticated}.
--         (Confirms we are only ADDING a definer function, not opening RLS.)
