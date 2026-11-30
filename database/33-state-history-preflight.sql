-- ============================================================================
-- 33-state-history-preflight.sql — READ-ONLY (C5) — ONE statement, one grid
-- ============================================================================
-- Why this exists: the client's recordStateTransition() inserts exactly the
-- repo columns (entity_type, entity_id, field, old_value, new_value,
-- changed_by, reason, metadata — v2-schema/schema.sql:737; `to_state` is only
-- a PARAMETER name mapped to new_value in state-history.ts:48). A read-only
-- REST probe on 2026-11-30 proved the LIVE table ALSO has out-of-band
-- `to_state` and `from_state` columns that no repo SQL defines, and holds
-- exactly one test row written with to_state='submitted', new_value=null.
-- Two candidate blockers for client inserts (both table-side, both handled
-- by 33-state-history-insert-fix.sql):
--   (a) to_state/from_state NOT NULL with no default -> 23502 on insert
--   (b) RLS ON with no INSERT policy                  -> 42501 on insert
-- Plus grants (c): missing table-level INSERT privilege -> 42501.
--
-- This single statement returns everything (formerly PR1–PR6; PR7's column
-- matrix is just the kind='column' rows — an ABSENT column = not present;
-- PR8 is known: 1 row, per the 2026-11-30 REST probe).
--
-- kind legend:  column    -> name, detail='type null=YES/NO', a=default,
--                            b=ordinal position
--               policy    -> name=polname, detail=polcmd (r=SELECT a=INSERT
--                            w=UPDATE d=DELETE *=ALL), a=USING, b=WITH CHECK
--               rls       -> detail='rls=true/false forced=...'
--               grant     -> detail='S= select I= insert U= update D= delete'
--               rule      -> detail=definition (repo expects 2 immutability
--                            rules; a 2026-11-30 sweep found ZERO live)
--               constraint-> detail=definition
--
-- Run in the Supabase SQL Editor. ZERO writes.
-- EXPECT: all 8 client columns present; to_state/from_state is_nullable
-- tells us if blocker (a) applies; kind='policy' shows whether blocker (b)
-- applies; kind='grant' row for authenticated tells us if (c) applies.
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
               polcmd::text,
               pg_get_expr(p.polqual,   p.polrelid),
               pg_get_expr(p.polwithcheck, p.polrelid)
          FROM pg_policy p
         WHERE p.polrelid = 'public.state_history'::regclass

        UNION ALL
        SELECT 'rls',
               'flags',
               'rls=' || relrowsecurity::text || ' forced=' || relforcerowsecurity::text,
               NULL,
               NULL
          FROM pg_class
         WHERE oid = 'public.state_history'::regclass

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
        SELECT 'rule', rulename::text, definition, NULL, NULL
          FROM pg_rules
         WHERE schemaname = 'public'
           AND tablename  = 'state_history'

        UNION ALL
        SELECT 'constraint', conname::text, pg_get_constraintdef(oid), NULL, NULL
          FROM pg_constraint
         WHERE conrelid = 'public.state_history'::regclass
      ) t
 ORDER BY kind, CASE WHEN kind = 'column' THEN lpad(b, 4, '0') ELSE name END;
