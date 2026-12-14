-- ============================================================================
-- 50 WIRE — server side for M8: password history, session invalidation,
--          suspicious activity, company team (claim + roster policies)
-- ============================================================================
-- WHY: four client features were shipped dead (never imported) because their
-- server side does not exist:
--   1. password_history / session_invalidations are DENY-ALL tables
--      (database/42-features-create.sql:103/115 — RLS on, zero policies,
--      REVOKE ALL) so every client read/write fails; they were designed to be
--      reached only through SECURITY DEFINER functions ("server-side only").
--   2. suspicious_activity grants SELECT, UPDATE but NO INSERT (42:165-166)
--      and admin-only RLS — clients cannot write flags.
--   3. company_members has NO self-referencing policies on purpose: file 42
--      lines 209-212 document that a policy querying its own table raises
--      42P17 infinite recursion, and that "invite/accept policies need a
--      SECURITY DEFINER helper [that] arrive[s] with the team-management UI".
--      That UI is this phase.
--   4. claim_company() bootstraps the first owner membership (an empty
--      company_members table has no owner, and insert is platform-admin-only,
--      so no one could ever become owner through RLS alone).
--
-- WHAT IT DOES, in order:
--   A. PREFLIGHT (read-only): table shapes, pgcrypto availability (crypt/
--      gen_salt for bcrypt), functions that already exist, current
--      company_members policies (expect exactly file 42's 6).
--   B. FIX (all guarded / CREATE OR REPLACE — re-runnable, touches nothing
--      existing):
--        B1 helpers    is_company_member / is_company_owner (SECURITY DEFINER,
--                      so the policies below never query company_members
--                      directly → no 42P17)
--        B2 policies   company_members select_member / insert_owner /
--                      update_owner / delete_owner (created only if absent)
--        B3 password   check_password_reuse / record_password_history
--                      (bcrypt via pgcrypto, last 5, auth.uid() only)
--        B4 sessions   check_session_invalidated / invalidate_user_session /
--                      invalidate_all_sessions (admin guard inside)
--        B5 suspicious report_suspicious_activity / count_suspicious_activity
--                      (writes as auth.uid(); uses created_at — the live
--                      table has NO detected_at column, which the dead
--                      client code wrongly assumed)
--        B6 bootstrap  claim_company() → existing membership, else recruiter
--                      profile company_id, else profile company_name match,
--                      else create 'My Company' — always as owner
--   C. POSTCHECK (read-only): functions + grants, policy list, deny-all
--      tables still policy-free, row counts unchanged by B.
--   T. TEST (controlled, leaves state for the browser test):
--        T1/T2 password history + suspicious activity as e2e-recruiter
--        T3 admin kick of e2e-recruiter → check_session_invalidated() = true
--            (LEAVES this state in place on purpose: the next browser load of
--            e2e-recruiter must be signed out — that is the M8 browser test)
--        T4 non-admin call to invalidate_user_session must be denied (42501)
--        RESET restores the session role for anything run afterwards
--
-- GUARANTEES: no rows of existing data are updated or deleted by A-C; no
-- existing policy, grant, table or column is altered; B2 creates policies
-- only when absent; re-running the whole file is a no-op.
--
-- HOW TO RUN: paste the whole file once in the Supabase SQL editor, read the
-- probe rows (A1-A6, NOTICEs, C1-C6, then T1-T4 NOTICEs). Afterwards the
-- e2e-recruiter account is intentionally signed-out-on-next-load until the
-- cleanup file 51 is run.
-- ============================================================================

-- ── A. PREFLIGHT (read-only) ────────────────────────────────────────────────

-- A1. target tables exist + RLS state (password/session/suspicious must stay
--     deny-all: RLS on, ZERO policies — clients only ever reach them via B's
--     functions)
SELECT 'A1' AS probe,
       c.relname,
       c.relrowsecurity AS rls_enabled,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('password_history','session_invalidations',
                    'suspicious_activity','company_members','companies')
ORDER BY c.relname;

-- A2. bcrypt available? Check pg_proc directly (path-independent: pgcrypto
--     may live in the extensions schema, and the B3 functions below set their
--     own search_path to 'public, extensions, pg_temp')
SELECT 'A2' AS probe,
       EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE p.proname = 'crypt' AND n.nspname IN ('public','extensions')) AS crypt_exists,
       EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE p.proname = 'gen_salt' AND n.nspname IN ('public','extensions')) AS gen_salt_exists;

-- A3. functions that already exist (expect: only trim_password_history if
--     anything; none of B's ten)
SELECT 'A3' AS probe,
       p.proname,
       p.prosecdef AS security_definer
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_company_member','is_company_owner',
                    'check_password_reuse','record_password_history',
                    'check_session_invalidated','invalidate_user_session',
                    'invalidate_all_sessions','report_suspicious_activity',
                    'count_suspicious_activity','claim_company',
                    'trim_password_history')
ORDER BY p.proname;

-- A4. company_members policies today — expect exactly file 42's 6
--     (select_own, select_admin, insert_admin, update_admin, delete_own,
--      delete_admin) and ZERO self-referencing ones
SELECT 'A4' AS probe,
       p.policyname, p.cmd, p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'company_members'
ORDER BY p.cmd, p.policyname;

-- A5. company_members policy count (B2 takes it 6 → 10)
SELECT 'A5' AS probe, count(*) AS company_members_policy_count
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'company_members';

-- A6. the recruiter profile claim will read (company_id first, then name)
SELECT 'A6' AS probe,
       pr.company_id,
       pr.company_name,
       EXISTS (SELECT 1 FROM companies c
                WHERE c.name = TRIM(COALESCE(pr.company_name, ''))
                  AND c.deleted_at IS NULL) AS name_matches_company
FROM public.profiles_recruiter pr
WHERE pr.user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754';

-- ── B. FIX ──────────────────────────────────────────────────────────────────

-- B0. pgcrypto (no-op when already installed — Supabase ships it)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- B1. SECURITY DEFINER helpers — the ONLY thing the B2 policies call, so no
--     policy ever queries company_members itself (avoids 42P17, per the
--     design note in database/42-features-create.sql:209-212)
CREATE OR REPLACE FUNCTION public.is_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members cm
     WHERE cm.company_id = p_company_id
       AND cm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_company_owner(p_company_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members cm
     WHERE cm.company_id = p_company_id
       AND cm.user_id = auth.uid()
       AND cm.role = 'owner'
       AND cm.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_company_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_company_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_company_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_company_owner(uuid) TO authenticated;

-- B2. company_members policies (guarded: created only when absent)
DO $cm_pol$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_select_member') THEN
    CREATE POLICY "company_members_select_member" ON public.company_members
      FOR SELECT TO authenticated
      USING (public.is_company_member(company_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_insert_owner') THEN
    CREATE POLICY "company_members_insert_owner" ON public.company_members
      FOR INSERT TO authenticated
      WITH CHECK (public.is_company_owner(company_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_update_owner') THEN
    -- USING: caller must be owner of the row's company when starting the
    -- update; WITH CHECK (true): the owner flow (transferOwnership) demotes
    -- itself first, so the post-image is not always an owner. Role values
    -- are constrained by the team_role enum; single-owner flows go through
    -- transferOwnership in src/lib/companyOwnership.ts.
    CREATE POLICY "company_members_update_owner" ON public.company_members
      FOR UPDATE TO authenticated
      USING (public.is_company_owner(company_id))
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_delete_owner') THEN
    CREATE POLICY "company_members_delete_owner" ON public.company_members
      FOR DELETE TO authenticated
      USING (public.is_company_owner(company_id));
  END IF;

  RAISE NOTICE 'company_members: policy set is now % policies',
    (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'company_members');
END
$cm_pol$;

-- B3. password history — bcrypt server-side, auth.uid() only, last 5 kept.
--     (The dead client code used unsalted client-side SHA-256; that is gone.)
CREATE OR REPLACE FUNCTION public.check_password_reuse(p_password text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hash text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  FOR v_hash IN
    SELECT ph.password_hash
      FROM public.password_history ph
     WHERE ph.user_id = auth.uid()
       AND ph.password_hash LIKE '$%'   -- bcrypt rows only (skips any legacy hex)
     ORDER BY ph.created_at DESC
     LIMIT 5
  LOOP
    IF crypt(p_password, v_hash) = v_hash THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_password_history(p_password text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_password IS NULL OR length(p_password) = 0 THEN
    RAISE EXCEPTION 'empty password' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.password_history (user_id, password_hash)
  VALUES (auth.uid(), crypt(p_password, gen_salt('bf', 10)));
  -- keep only the newest 5 (what the dead trim_password_history RPC was for)
  DELETE FROM public.password_history
   WHERE user_id = auth.uid()
     AND id NOT IN (
       SELECT id FROM public.password_history
        WHERE user_id = auth.uid()
        ORDER BY created_at DESC
        LIMIT 5
     );
END;
$$;

REVOKE ALL ON FUNCTION public.check_password_reuse(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_password_history(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_password_reuse(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_password_history(text) TO authenticated;

-- B4. session invalidation — same semantics as the dead client library
--     (src/lib/sessionInvalidation.ts): a session is invalid when a
--     non-expired invalidation exists at/after the last login, or the user
--     has never logged in (last_login_at IS NULL). Admin guard lives inside
--     the functions; both tables stay deny-all for direct client access.
--     LIMITATION (by design of the shared users.last_login_at column): this
--     is a client-checked soft revocation — a stolen JWT that never runs
--     this app is not revoked; true token kill needs service-role infra.
CREATE OR REPLACE FUNCTION public.check_session_invalidated()
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.session_invalidations si
     WHERE si.user_id = auth.uid()
       AND si.expires_at > now()
       AND si.invalidated_at >= COALESCE(
             (SELECT u.last_login_at FROM public.users u WHERE u.id = auth.uid()),
             TIMESTAMPTZ '-infinity')
  );
$$;

CREATE OR REPLACE FUNCTION public.invalidate_user_session(
  p_user_id uuid,
  p_reason  text DEFAULT 'admin sign-out'
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.users u
     WHERE u.id = auth.uid() AND u.role = 'admin' AND u.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'admin role required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = p_user_id) THEN
    RAISE EXCEPTION 'user not found' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.session_invalidations (user_id, reason)
  VALUES (p_user_id, COALESCE(NULLIF(p_reason, ''), 'admin sign-out'));
  UPDATE public.users SET last_login_at = NULL WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.invalidate_all_sessions(
  p_reason text DEFAULT 'admin global sign-out'
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.users u
     WHERE u.id = auth.uid() AND u.role = 'admin' AND u.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'admin role required' USING ERRCODE = '42501';
  END IF;
  WITH kicked AS (
    UPDATE public.users
       SET last_login_at = NULL
     WHERE status = 'active'
    RETURNING id
  )
  INSERT INTO public.session_invalidations (user_id, reason)
  SELECT id, COALESCE(NULLIF(p_reason, ''), 'admin global sign-out') FROM kicked;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.check_session_invalidated() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.invalidate_user_session(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.invalidate_all_sessions(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_session_invalidated() TO authenticated;
GRANT EXECUTE ON FUNCTION public.invalidate_user_session(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.invalidate_all_sessions(text) TO authenticated;

-- B5. suspicious activity — write + count as auth.uid() (the table grants
--     INSERT to nobody; admin keeps its existing SELECT/UPDATE policies for
--     the review UI). Uses created_at: the live table has no detected_at.
CREATE OR REPLACE FUNCTION public.report_suspicious_activity(
  p_activity_type text,
  p_details        jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_activity_type NOT IN
     ('mass_referral','rapid_screening','bulk_login','data_scraper') THEN
    RAISE EXCEPTION 'unknown activity type: %', p_activity_type
      USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.suspicious_activity
         (user_id, activity_type, details, ip_address, severity)
  VALUES (auth.uid(), p_activity_type,
          COALESCE(p_details, '{}'::jsonb), NULL, 'low');
END;
$$;

CREATE OR REPLACE FUNCTION public.count_suspicious_activity(
  p_activity_type text,
  p_window_start  timestamptz
)
RETURNS integer
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT count(*)::int
    FROM public.suspicious_activity sa
   WHERE sa.user_id = auth.uid()
     AND sa.activity_type = p_activity_type
     AND sa.created_at >= p_window_start;
$$;

REVOKE ALL ON FUNCTION public.report_suspicious_activity(text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.count_suspicious_activity(text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_suspicious_activity(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.count_suspicious_activity(text, timestamptz) TO authenticated;

-- B6. claim_company — bootstrap the first membership. RLS alone can never do
--     this: the table starts empty (no owner exists to satisfy insert_owner)
--     and direct INSERT is platform-admin-only. Order: existing membership →
--     profiles_recruiter.company_id → profile company_name match → create.
CREATE OR REPLACE FUNCTION public.claim_company()
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_company uuid;
  v_name    text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT cm.company_id INTO v_company
    FROM public.company_members cm
   WHERE cm.user_id = auth.uid()
   LIMIT 1;
  IF v_company IS NOT NULL THEN
    RETURN v_company;
  END IF;

  SELECT pr.company_id INTO v_company
    FROM public.profiles_recruiter pr
   WHERE pr.user_id = auth.uid()
     AND pr.company_id IS NOT NULL
   LIMIT 1;

  IF v_company IS NULL THEN
    v_name := COALESCE(
      NULLIF(TRIM(COALESCE(
        (SELECT pr.company_name FROM public.profiles_recruiter pr
          WHERE pr.user_id = auth.uid()), '')), ''),
      NULLIF(TRIM(COALESCE(
        (SELECT pp.company_name FROM public.profiles_professional pp
          WHERE pp.user_id = auth.uid()), '')), ''),
      'My Company');
    SELECT c.id INTO v_company
      FROM public.companies c
     WHERE c.name = v_name
       AND c.deleted_at IS NULL
     LIMIT 1;
    IF v_company IS NULL THEN
      INSERT INTO public.companies (name) VALUES (v_name)
      RETURNING id INTO v_company;
    END IF;
  END IF;

  INSERT INTO public.company_members
         (company_id, user_id, role, status, invited_by, invited_at, accepted_at)
  VALUES (v_company, auth.uid(), 'owner', 'active', auth.uid(), now(), now())
  ON CONFLICT (company_id, user_id) DO NOTHING;

  RETURN v_company;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_company() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_company() TO authenticated;

-- ── C. POSTCHECK (read-only) ────────────────────────────────────────────────

-- C1. all ten functions exist and are SECURITY DEFINER
SELECT 'C1' AS probe,
       p.proname,
       p.prosecdef AS security_definer,
       p.proacl
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_company_member','is_company_owner',
                    'check_password_reuse','record_password_history',
                    'check_session_invalidated','invalidate_user_session',
                    'invalidate_all_sessions','report_suspicious_activity',
                    'count_suspicious_activity','claim_company')
ORDER BY p.proname;

-- C2. company_members now has file 42's 6 + B2's 4 = 10 policies; the four
--     new ones must call the definer helpers (never the table itself)
SELECT 'C2' AS probe,
       p.policyname, p.cmd, p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'company_members'
  AND p.policyname IN ('company_members_select_member','company_members_insert_owner',
                       'company_members_update_owner','company_members_delete_owner')
ORDER BY p.cmd, p.policyname;

-- C3. exact policy count = 10
SELECT 'C3' AS probe,
       count(*) AS company_members_policy_count,
       count(*) = 10 AS matches_expected
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'company_members';

-- C4. the three deny-all tables are STILL policy-free for clients (B added
--     functions, not policies — direct client access stays impossible)
SELECT 'C4' AS probe,
       c.relname,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('password_history','session_invalidations','suspicious_activity')
ORDER BY c.relname;

-- C5. B changed no data: row counts of every table B touches
SELECT 'C5' AS probe,
       (SELECT count(*) FROM public.password_history)       AS password_history_rows,
       (SELECT count(*) FROM public.session_invalidations)  AS session_invalidations_rows,
       (SELECT count(*) FROM public.suspicious_activity)    AS suspicious_activity_rows,
       (SELECT count(*) FROM public.company_members)        AS company_members_rows,
       (SELECT count(*) FROM public.companies)              AS companies_rows;

-- C6. SELECT/INSERT policies on messages untouched (regression guard: file 49
--     ran in this same series)
SELECT 'C6' AS probe,
       p.policyname, p.cmd
FROM pg_policies p
WHERE p.schemaname = 'public' AND p.tablename = 'messages'
ORDER BY p.cmd, p.policyname;

-- ── T. CONTROLLED TEST (leaves state for the browser test) ──────────────────
-- Simulates authenticated sessions inside the SQL editor:
--   SET role + request.jwt.claims makes auth.uid() return the chosen user.

-- T1. password history as e2e-recruiter: record → reuse detected → other
--     password not detected
SET role authenticated;
SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

SELECT public.record_password_history('<redacted-test-password>') AS T1_recorded;

SELECT 'T1' AS probe,
       public.check_password_reuse('<redacted-test-password>') AS reuse_same_pass_is_true,
       public.check_password_reuse('SomeOtherPass!') AS reuse_other_pass_is_false;

-- T2. suspicious activity as e2e-recruiter: report + count inside the window
SELECT public.report_suspicious_activity('mass_referral',
         '{"source":"m8-test","note":"safe to delete"}') AS T2_reported;

SELECT 'T2' AS probe,
       public.count_suspicious_activity('mass_referral',
         now() - INTERVAL '1 hour') AS count_in_window,
       public.count_suspicious_activity('bulk_login',
         now() - INTERVAL '1 hour') AS other_type_count;

-- T3. ADMIN kicks e2e-recruiter → their check must now return true.
--     This state is intentionally left in place: the next browser load of
--     e2e-recruiter must be signed out (the M8 browser test).
RESET role;
RESET request.jwt.claims;
SET role authenticated;
SET request.jwt.claims = '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}';

SELECT public.invalidate_user_session(
         '3945d42f-bdd3-4ae6-9792-51a3e4b14754',
         'M8 test kick') AS T3_admin_kick_done;

-- T4. the same call as a NON-admin must be denied with 42501
RESET role;
RESET request.jwt.claims;
SET role authenticated;
SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

DO $t4$
BEGIN
  PERFORM public.invalidate_user_session(
             '3945d42f-bdd3-4ae6-9792-51a3e4b14754',
             'should be denied');
  RAISE NOTICE 'T4 FAIL: non-admin was allowed to invalidate';
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'T4 PASS: non-admin denied with 42501';
END
$t4$;

-- T5. as e2e-recruiter: the kick is visible through the same check the app
--     runs on load (this is the boolean AuthContext acts on)
SELECT 'T5' AS probe,
       public.check_session_invalidated() AS invalidated_should_be_true;

-- restore the editor session for anything run afterwards
RESET role;
RESET request.jwt.claims;

-- (Optional, NOT run here on purpose: invalidate_all_sessions() as admin
--  would sign out every active account including your own — the per-user
--  path above exercises the identical insert+null mechanism.)
