-- ============================================================================
-- 37 POSTCHECK — notify_user()  (audit C8)
-- ============================================================================
-- READ-ONLY. Run after 37-notify-user-function.sql, paste the full result.
-- Compare PC3 against preflight P2 — they must be identical.
-- ============================================================================

-- PC1. function exists as SECURITY DEFINER with explicit search_path
SELECT 'PC1' AS probe,
       p.proname,
       p.prosecdef                    AS security_definer,
       p.proconfig                    AS search_path_config,
       pg_get_function_arguments(p.oid) AS args,
       l.lanname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
JOIN pg_language l  ON l.oid = p.prolang
WHERE n.nspname = 'public' AND p.proname = 'notify_user';
-- EXPECT: security_definer = true,
--         search_path_config = {"search_path=public, pg_temp"} (or
--         {search_path=public,pg_temp}), args = the 6 parameters.

-- PC2. execute grants as recorded in the function's ACL.
--      (Reads pg_proc.proacl directly instead of has_function_privilege(),
--       which raises 42883 when the function is missing and aborts the whole
--       batch — and has_function_privilege('public', ...) is invalid because
--       PUBLIC is not a role. This probe cannot abort: 0 rows simply means
--       the function does not exist yet.)
SELECT 'PC2' AS probe, p.proname, p.proacl
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'notify_user';
-- EXPECT: 1 row, proacl = {authenticated=X} — EXECUTE granted to
--         authenticated only: no anon entry, no PUBLIC entry (the REVOKE
--         removed the default PUBLIC grant). 0 rows = function not created.

-- PC3. notifications policies UNCHANGED (identical to preflight P2 — this is
--      the "do NOT loosen the insert policy" proof)
SELECT 'PC3' AS probe, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
ORDER BY policyname;
-- EXPECT: byte-identical to preflight P2.

-- PC4. party guard present in the source
SELECT 'PC4' AS probe,
       p.prosrc LIKE '%is not a party to referral%'      AS caller_must_be_party,
       p.prosrc LIKE '%Recipient is not a party%'        AS recipient_must_be_party,
       p.prosrc LIKE '%entity_type IS DISTINCT FROM ''referral''' AS referral_entity_gate,
       p.prosrc LIKE '%auth.uid()%'                      AS binds_to_auth_uid
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'notify_user';
-- EXPECT: all four true.

-- PC5. anon still cannot reach the table at all
SELECT 'PC5' AS probe, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'notifications'
  AND (roles @> ARRAY['anon']::name[] OR cmd = 'INSERT');
-- EXPECT: same single INSERT TO authenticated row as preflight P5.
