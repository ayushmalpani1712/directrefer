-- ============================================================================
-- 31. delete_my_account — self-service hard delete (RPC, SECURITY DEFINER)
-- ============================================================================
-- Fixes audit item C4: the client-side delete loop in Settings.tsx can never
-- work — it runs under RLS (every DELETE silently affects 0 rows), it filtered
-- messages on a column that does not exist (messages.user_id -> live 42703),
-- it checked errors only AFTER all deletes had run, and anon can never remove
-- the auth user (no admin API from the browser). Result today: guaranteed
-- failure toast, account never deleted.
--
-- This file installs ONE function that does the whole job atomically:
--
--   1. Resolve uid from the JWT (auth.uid()); reject when absent.
--   2. Reject admins (server-side — the UI guard is not a security boundary).
--   3. VALIDATE the incoming foreign-key graph on public.users: every FK
--      column must be one of (a) ON DELETE CASCADE / SET NULL — handled by the
--      FK itself, (b) in the delete list, or (c) in the nullify list.
--      Every uncovered pair is COLLECTED and RAISEd in ONE exception BEFORE
--      any row is touched -> full rollback -> "nothing was deleted" is always
--      true on failure, and one re-run reports ALL blockers at once.
--   4. Delete my messages inside my conversations (both directions), then my
--      messages anywhere, then the conversation rows — order satisfies
--      messages.conversation_id -> conversations.
--   5. Walk the explicit (table, column) delete list in order (leaves before
--      parents). Missing table (C2 tables not yet migrated) = skip; table
--      exists but column missing = RAISE before touching anything (preflight
--      31-delete-account-preflight.sql catches this first).
--   6. Nullify actor-only references on other people's rows (approved_by,
--      invited_by, changed_by, reviewed_by, updated_by, created_by) plus
--      matches.professional_id (live NO ACTION despite repo SET NULL — drift)
--      so an actor leaving never destroys rows owned by someone else. Note:
--      state_history carries DO INSTEAD NOTHING rules in v2-schema — if its
--      UPDATE gets swallowed there, step 7 fails with 23503 and rolls back
--      cleanly (never partial); preflight P9 detects those rules before the
--      RPC ever runs.
--   7. DELETE public.users row, then auth.users row (last, so a failure there
--      rolls everything back; a retry converges because steps 1-6 are
--      idempotent).
--   8. RETURNS jsonb with per-statement row counts = test evidence.
--
-- Security: SECURITY DEFINER (owner postgres) bypasses RLS for the delete by
-- design; NO policy is created or relaxed; GRANT EXECUTE to authenticated
-- ONLY (anon and PUBLIC revoked); the function never touches users.role.
--
-- Run order (staging first if you have one):
--   1. SNAPSHOT / BACKUP of public.users + auth.users (your rollback path)
--   2. database/31-delete-account-preflight.sql   (read-only; P2 must show 0 UNCOVERED)
--   3. database/31-delete-account-rpc.sql         (this file)
--   4. database/31-delete-account-postcheck.sql   (read-only)
--   5. Functional test: I invoke the RPC from the e2e-audit-20261127 session
--      (doubles as T1 cleanup), verify users row + auth user are gone and
--      login is rejected, then we ship the paired Settings.tsx change.
--
-- Pairing frontend change (ships with this SQL):
--   src/pages/Settings.tsx onConfirm: 10-table client loop -> supabase.rpc('delete_my_account')
--
-- Rollback: DROP FUNCTION public.delete_my_account(); (drops nothing else;
-- the function only deletes rows when a user calls it on their own account).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_role     text;
  v_n        bigint;
  v_pair     text[];
  v_table    text;
  v_col      text;
  v_fk       record;
  v_counts   jsonb := '{}'::jsonb;
  v_blockers text := '';
  -- DELETE list: order matters (leaves before parents; messages before
  -- conversations; referral_incentives before referrals).
  -- Every column below was verified against live client code or against the
  -- CREATE TABLE in v2-schema/migration-36-features.sql / database files.
  v_del_pairs text[][] := ARRAY[
    ARRAY['notifications','user_id'],
    ARRAY['bookmarks','user_id'],
    ARRAY['reports','reporter_id'],
    ARRAY['admin_logs','admin_id'],
    ARRAY['profiles_job_seeker','user_id'],
    ARRAY['profiles_professional','user_id'],
    ARRAY['profiles_recruiter','user_id'],
    ARRAY['applications','candidate_id'],
    ARRAY['profile_drafts','user_id'],
    ARRAY['trust_scores','user_id'],
    ARRAY['profile_skills','profile_id'],
    ARRAY['verification_requests','user_id'],
    ARRAY['screening_attempts','candidate_id'],
    ARRAY['matches','candidate_id'],
    ARRAY['profile_history','user_id'],
    ARRAY['trust_score_adjustments','user_id'],
    ARRAY['notification_preferences','user_id'],
    ARRAY['professional_capacities','user_id'],
    ARRAY['error_logs','user_id'],
    ARRAY['job_alerts','user_id'],
    ARRAY['company_members','user_id'],
    ARRAY['screening_references','candidate_id'],
    ARRAY['referral_incentives','professional_id'],
    ARRAY['suspicious_activity','user_id'],
    ARRAY['password_history','user_id'],
    ARRAY['session_invalidations','user_id'],
    ARRAY['referrals','requester_id'],
    ARRAY['referrals','professional_id'],
    ARRAY['messages','sender_id'],
    ARRAY['conversations','user_a_id'],
    ARRAY['conversations','user_b_id']
  ];
  -- NULLIFY list: actor columns on rows owned by other users. The loop below
  -- is lenient (missing table or column = skip), so entries verified against
  -- live columns only keep this list honest without risking a hard RAISE.
  v_null_pairs text[][] := ARRAY[
    ARRAY['referral_incentives','approved_by'],
    ARRAY['company_members','invited_by'],
    ARRAY['state_history','changed_by'],
    ARRAY['screening_attempts','reviewed_by'],
    ARRAY['platform_settings','updated_by'],
    ARRAY['announcements','created_by'],
    ARRAY['matches','professional_id']
  ];
BEGIN
  -- 1. identity
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- 2. server-side admin guard (UI guard exists at Settings.tsx button)
  SELECT u.role INTO v_role FROM public.users u WHERE u.id = v_uid;
  IF v_role = 'admin' THEN
    RAISE EXCEPTION 'Admin accounts cannot self-delete. Contact another admin.';
  END IF;

  -- 3. validate the incoming FK graph BEFORE any delete runs
  FOR v_fk IN
    SELECT c.conrelid::regclass::text AS tbl,
           a.attname                  AS col,
           c.confdeltype              AS del,
           cardinality(c.conkey)      AS ncols
      FROM pg_constraint c
      JOIN pg_attribute a
        ON a.attrelid = c.conrelid
       AND a.attnum   = c.conkey[1]
     WHERE c.contype = 'f'
       AND c.confrelid = 'public.users'::regclass
       AND c.conrelid  <> 'public.users'::regclass
  LOOP
    -- CASCADE and SET NULL remove the reference themselves
    CONTINUE WHEN v_fk.del IN ('c', 'n');
    IF v_fk.ncols > 1 THEN
      v_blockers := v_blockers || format(' %s.%s [multi-column FK];', v_fk.tbl, v_fk.col);
      CONTINUE;
    END IF;
    -- unnest() would FLATTEN a 2-D array into scalar text (p[1] then errors
    -- with 42804 "cannot subscript type text"); generate_subscripts keeps
    -- the row structure so each (table, column) pair stays intact.
    IF EXISTS (SELECT 1 FROM generate_subscripts(v_del_pairs, 1) i
                WHERE v_del_pairs[i][1] = v_fk.tbl AND v_del_pairs[i][2] = v_fk.col)
       OR EXISTS (SELECT 1 FROM generate_subscripts(v_null_pairs, 1) i
                WHERE v_null_pairs[i][1] = v_fk.tbl AND v_null_pairs[i][2] = v_fk.col) THEN
      CONTINUE;
    END IF;
    v_blockers := v_blockers || format(' %s.%s [on_delete=%s];',
      v_fk.tbl, v_fk.col,
      CASE v_fk.del WHEN 'a' THEN 'NO ACTION'
                    WHEN 'r' THEN 'RESTRICT'
                    WHEN 'd' THEN 'SET DEFAULT'
                    ELSE v_fk.del::text END);
  END LOOP;
  IF v_blockers <> '' THEN
    RAISE EXCEPTION 'Deletion blocked: uncovered FK(s) to users:% Nothing was deleted. Contact support with this message.', v_blockers;
  END IF;

  -- 4. messages: everything inside my conversations first (covers messages the
  --    other side wrote), then anything I sent anywhere, then the rows.
  IF to_regclass('public.messages') IS NOT NULL
     AND to_regclass('public.conversations') IS NOT NULL THEN
    EXECUTE 'DELETE FROM public.messages
              WHERE conversation_id IN (SELECT id FROM public.conversations
                                         WHERE user_a_id = $1 OR user_b_id = $1)'
      USING v_uid;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('messages.in_my_conversations', v_n);
  END IF;

  -- 5. explicit delete list
  FOREACH v_pair SLICE 1 IN ARRAY v_del_pairs LOOP
    v_table := v_pair[1];
    v_col   := v_pair[2];
    IF to_regclass('public.' || v_table) IS NULL THEN
      CONTINUE; -- table not migrated yet (C2 / pending SQL): nothing to delete
    END IF;
    IF NOT EXISTS (SELECT 1
                     FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name   = v_table
                      AND column_name  = v_col) THEN
      RAISE EXCEPTION 'Deletion blocked: column %.% does not exist but the table does. Nothing was deleted. Run 31-delete-account-preflight.sql and contact support.', v_table, v_col;
    END IF;
    EXECUTE format('DELETE FROM public.%I WHERE %I = $1', v_table, v_col)
      USING v_uid;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object(v_table || '.' || v_col, v_n);
  END LOOP;

  -- 6. nullify actor columns on rows owned by others (guarded: column may not
  --    exist yet when migration-36 has not run)
  FOREACH v_pair SLICE 1 IN ARRAY v_null_pairs LOOP
    v_table := v_pair[1];
    v_col   := v_pair[2];
    IF to_regclass('public.' || v_table) IS NULL THEN
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1
                     FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name   = v_table
                      AND column_name  = v_col) THEN
      CONTINUE;
    END IF;
    EXECUTE format('UPDATE public.%I SET %I = NULL WHERE %I = $1', v_table, v_col, v_col)
      USING v_uid;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object(v_table || '.' || v_col || '.nulled', v_n);
  END LOOP;

  -- 7. the account rows themselves (auth last: failure there rolls back all)
  DELETE FROM public.users WHERE id = v_uid;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_counts := v_counts || jsonb_build_object('public.users', v_n);

  DELETE FROM auth.users WHERE id = v_uid;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_counts := v_counts || jsonb_build_object('auth.users', v_n);

  RETURN v_counts;
END;
$$;

-- EXECUTE for humans only: authenticated callers of their own account.
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

NOTIFY pgrst, 'reload schema';
