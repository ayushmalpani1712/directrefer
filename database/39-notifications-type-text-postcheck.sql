-- ============================================================================
-- 39 POSTCHECK — notifications.type: enum -> text  (audit C8)
-- ============================================================================
-- READ-ONLY. Run after 39-notifications-type-text.sql, paste the full result.
-- The write proof (notify_user with 'referral_submitted' -> row lands ->
-- recipient sees it -> cleanup) is done separately over REST.
-- ============================================================================

-- PC1. the column is now text (data_type = text, udt_name = text)
SELECT 'PC1' AS probe,
       c.data_type,
       c.udt_name,
       c.is_nullable,
       COALESCE(c.column_default, '<none>') AS column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name  = 'notifications'
  AND c.column_name = 'type';
-- EXPECT: data_type = 'text', udt_name = 'text', is_nullable = 'NO'.

-- PC2. full shape unchanged apart from the type column (compare with 38 PC2:
--      identical rows except PC1 above)
SELECT 'PC2' AS probe,
       column_name,
       data_type,
       is_nullable,
       COALESCE(column_default, '<none>') AS column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY ordinal_position;
-- EXPECT: same column list as 38 PC2; entity_type/entity_id still present
--         (text / uuid).

-- PC3. policies STILL byte-identical to 37 preflight P2 / 37 postcheck PC3 /
--      38 postcheck PC3 — this file must not have touched RLS
SELECT 'PC3' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
ORDER BY policyname;
-- EXPECT: identical to the before-snapshot.

-- PC4. notify_user still present, unchanged (created by 37-function)
SELECT 'PC4' AS probe,
       p.prosecdef AS security_definer,
       p.proconfig  AS search_path_config,
       p.proacl     AS acl
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'notify_user';
-- EXPECT: 1 row, security_definer = true, search_path = {public,pg_temp},
--         acl = {authenticated=X}.

-- PC5. the enum type itself still exists (left in place on purpose — other
--      columns such as notification_preferences.type may use it)
SELECT 'PC5' AS probe, t.typname
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public' AND t.typname = 'notification_type';
-- EXPECT: 1 row (informational; 0 rows is also acceptable if nothing else
--         uses it — Postgres cannot drop it automatically anyway).

-- PC6. no rows rewritten
SELECT 'PC6' AS probe, count(*) AS total_rows
FROM public.notifications;
-- EXPECT: 0 (table was empty before this fix).
