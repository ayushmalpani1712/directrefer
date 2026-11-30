-- ============================================================================
-- 33-state-history-postcheck.sql — READ-ONLY verification after the fix
-- ============================================================================
-- Run AFTER 33-state-history-insert-fix.sql. ONE statement, one grid.
--
-- EXPECT (preflight 2026-11-30 recorded the baseline; the fix changes ONE
-- thing — to_state null=NO -> null=YES):
--   column    -> to_state ' null=YES' AND from_state ' null=YES' (fix drops
--                NOT NULL on to_state only; from_state was already nullable;
--                columns themselves are never dropped). Every other column
--                identical to preflight. to_state still null=NO = FAIL.
--   policy    -> EXACTLY the two baseline policies, nothing more:
--                state_history_insert_scoped (cmd a=INSERT, TO PUBLIC) and
--                state_history_select_scoped (cmd r=SELECT, TO PUBLIC).
--                HISTORY: the first postcheck (2026-11-30) caught a third
--                policy "State history insert" — the fix's guard typo
--                (polcmd 'i' vs the real 'a'); 34-drop-redundant-insert-
--                policy.sql removes it (permission-neutral subset).
--                This run: exactly two policies = PASS; a third = FAIL.
--                detail carries each policy's TO roles (PUBLIC or role
--                list) for the security report.
--   grant     -> unchanged from preflight (authenticated S=Y I=Y; anon also
--                I=Y — pre-existing, recorded for the security report).
--   rls       -> 'rls=true forced=false' unchanged.
--   rule      -> none (informational).
--
-- Any row contradicting EXPECT = FAIL -> paste it, do not proceed to testing.
-- ZERO writes.
-- ============================================================================

SELECT kind, name, detail, a, b
  FROM (
        SELECT 'column' AS kind,
               column_name::text AS name,
               data_type::text || ' null=' || is_nullable::text AS detail,
               column_default AS a,
               ordinal_position::text AS b
          FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name   = 'state_history'

        UNION ALL
        SELECT 'policy',
               polname::text,
               polcmd::text || ' TO ' ||
                 CASE WHEN COALESCE(array_length(p.polroles, 1), 0) = 0
                           OR p.polroles = ARRAY[0]::oid[] THEN 'PUBLIC'
                      ELSE array_to_string(ARRAY(SELECT r.rolname FROM pg_roles r WHERE r.oid = ANY (p.polroles)), ',')
                 END,
               pg_get_expr(p.polqual,   p.polrelid),
               pg_get_expr(p.polwithcheck, p.polrelid)
          FROM pg_policy p
         WHERE p.polrelid = 'public.state_history'::regclass

        UNION ALL
        SELECT 'grant',
               rolname::text,
               'S=' || CASE WHEN has_table_privilege(rolname, 'public.state_history', 'SELECT') THEN 'Y' ELSE 'N' END
                || ' I=' || CASE WHEN has_table_privilege(rolname, 'public.state_history', 'INSERT') THEN 'Y' ELSE 'N' END
                || ' U=' || CASE WHEN has_table_privilege(rolname, 'public.state_history', 'UPDATE') THEN 'Y' ELSE 'N' END
                || ' D=' || CASE WHEN has_table_privilege(rolname, 'public.state_history', 'DELETE') THEN 'Y' ELSE 'N' END,
               NULL,
               NULL
          FROM pg_roles
         WHERE rolname IN ('anon', 'authenticated', 'service_role')

        UNION ALL
        SELECT 'rls',
               'flags',
               'rls=' || relrowsecurity::text || ' forced=' || relforcerowsecurity::text,
               NULL,
               NULL
          FROM pg_class
         WHERE oid = 'public.state_history'::regclass

        UNION ALL
        SELECT 'rule', rulename::text, definition, NULL, NULL
          FROM pg_rules
         WHERE schemaname = 'public'
           AND tablename  = 'state_history'
      ) t
 ORDER BY kind, CASE WHEN kind = 'column' THEN lpad(b, 4, '0') ELSE name END;
