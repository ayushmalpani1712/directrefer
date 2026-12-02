-- ============================================================================
-- 38 POSTCHECK — notifications.entity_type / entity_id  (audit C8)
-- ============================================================================
-- READ-ONLY. Run after 38-notifications-entity-columns.sql, paste the full
-- result. The positive-path proof (notify_user rpc -> recipient sees the row)
-- is done separately over REST and does not require this file.
-- ============================================================================

-- PC1. both columns present with the expected types, nullable (no default,
--      so existing rows are untouched and inserts keep working)
SELECT 'PC1' AS probe,
       c.column_name,
       c.data_type,
       c.is_nullable,
       COALESCE(c.column_default, '<none>') AS column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name   = 'notifications'
  AND c.column_name IN ('entity_type', 'entity_id')
ORDER BY c.column_name;
-- EXPECT: 2 rows — entity_type/text/YES/<none>, entity_id/uuid/YES/<none>.
--         0 or 1 rows = fix did not run.

-- PC2. full notifications shape (ground truth, same style as 37 preflight P1)
SELECT 'PC2' AS probe,
       column_name,
       data_type,
       is_nullable,
       COALESCE(column_default, '<none>') AS column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY ordinal_position;
-- EXPECT: user_id/type/title NOT NULL, plus description, channel, read,
--         read_at, entity_type, entity_id, created_at.

-- PC3. notifications policies STILL byte-identical to 37 preflight P2 / 37
--      postcheck PC3 — this file must not have touched RLS
SELECT 'PC3' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
ORDER BY policyname;
-- EXPECT: identical to the before-snapshot.

-- PC4. notify_user still present and unchanged (created by 37-function)
SELECT 'PC4' AS probe,
       p.prosecdef AS security_definer,
       p.proconfig  AS search_path_config,
       p.proacl     AS acl
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'notify_user';
-- EXPECT: 1 row, security_definer = true, search_path = {public,pg_temp},
--         acl = {authenticated=X}.

-- PC5. no rows rewritten (read counter must be unchanged in count; entity
--      columns are NULL everywhere because no notification carries one yet)
SELECT 'PC5' AS probe,
       count(*)                                        AS total_rows,
       count(entity_type)                              AS rows_with_entity_type,
       count(entity_id)                                AS rows_with_entity_id
FROM public.notifications;
-- EXPECT: informational — rows_with_* <= total_rows. A crash here means the
--         fix did not run.
