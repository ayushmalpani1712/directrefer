-- ============================================================================
-- 52 SINGLE-ROLE ENFORCEMENT — R1/R2/R6 (role guard, role-aware profile RLS,
--    single active profile, role_change_requests + approve RPC)
-- ============================================================================
-- WHY (audit, Phase 8 / R-section):
--   R1  nothing in the DB stops a user holding rows in more than one profile
--       table, and nothing stops a user rewriting users.role themselves.
--   R2  route guards resolved the workspace (active_workspace / cookie / URL)
--       instead of users.role, so any account could open any role's pages.
--   R6  users.role was self-editable: BEFORE this file,
--       PATCH /rest/v1/users {"role":"professional"} as the row's owner
--       returned HTTP 200 (observed 2026-12-04, restored immediately).
--
-- WHAT THIS FILE DOES (server side only; client ships in the same commit):
--   A. my_role() helper + trg_users_role_guard: any users.role change is
--      refused (42501) unless the caller is an admin or the session has
--      app.role_change_approved='on' (set only inside approve_role_change()).
--   B. Profile-table RLS becomes role-aware for WRITES (per user decision
--      2026-12-04: cross-role SELECT of other users' rows is deliberately
--      KEPT — public profiles, referral browsing, candidate search and
--      message display names depend on it; D3/anon policies untouched):
--        INSERT/UPDATE on profiles_*  = own row AND my_role() matches the
--        table's role, OR is_admin() (admin gets all three tables).
--      SELECT policies are unchanged.
--   C. trg_single_active_profile on all three profile tables: an INSERT or
--      un-archive is refused unless users.role matches the table AND the user
--      has no other ACTIVE (deleted_at IS NULL) profile row. Existing rows
--      are not touched (P2 lists any pre-existing dual-profile users).
--   D. role_change_requests + RLS (own SELECT, admin ALL; DML only via the
--      definer RPCs so the request checks cannot be bypassed).
--   E. request_role_change(to_role) — rejects, in order:
--        E1 not authenticated (42501)
--        E2 to_role = 'admin' (admin is granted, never requested)
--        E3 to_role = current role (no-op)
--        E4 any PENDING request already exists for this user (one at a time)
--        E5 open referrals: deleted_at IS NULL AND status::text NOT IN
--           ('declined','rejected','closed','expired','hired') AND
--           (requester_id OR professional_id = caller) — 'pending',
--           'requested','under_review','accepted','referral_submitted',
--           'application_submitted' all count as open. status is cast to
--           text because the LIVE referral_status is the v1 'pending' shape
--           (file 44 proved v2's 'requested' 22P02s): the list covers BOTH
--           v1 and v2 terminal values, and a value the live enum lacks
--           simply never matches instead of aborting the RPC.
--        E6 active applications: deleted_at IS NULL AND status::text IN
--           ('submitted','screening','shortlisted','interview','offered')
--           AND candidate_id = caller ('accepted' = landed, does NOT block;
--           'rejected'/'withdrawn' are terminal; ::text for the same reason)
--      returns the new request id.
--   F. approve_role_change(request_id) — admin-only (42501 otherwise):
--        F1 request must exist and be 'pending'
--        F2 to_role='recruiter' always needs an admin: this function IS the
--           only approval path and is admin-only — never auto-approved
--        F3 from_role='job_seeker' AND to_role='professional' requires
--           users.professional_verified = true (existing verification)
--        F4 sets app.role_change_approved (transaction-local), updates
--           users.role, ARCHIVES (deleted_at = now(), never deletes) the old
--           role's profile row, then creates the new profile if missing
--           (re-activates an archived row instead of inserting), and finally
--           marks the request approved (reviewed_by/reviewed_at).
--      reject_role_change(request_id) — same admin/pending guards, marks
--      rejected. The admin Approvals screen calls these two.
--
-- HOW TO RUN: paste ONCE in the Supabase SQL editor, then paste the full
-- output back (P1-P8, C1-C5, and every T NOTICE). Runs as one session; the
-- T section simulates authenticated users via SET request.jwt.claims (same
-- technique as file 50) and RESTORES every account it touches (T6 proves it).
--
-- DEPENDENCY: run TOGETHER with this phase's client commit. The old
-- ensureUserRow() rewrote users.role from signup metadata on every login —
-- if only this file ran, the next login would silently undo an approved role
-- change. The shipped client stops writing role on login.
--
-- MANUAL ROLE FIX (outside the app), if ever needed in the SQL editor:
--   SET app.role_change_approved = 'on';
--   UPDATE users SET role = 'recruiter' WHERE id = '<uuid>';
--   SET app.role_change_approved = 'off';
--
-- LIMITATIONS: role requests send no email (no mail path in this project);
-- admin screens and RPCs are the review loop. Existing dual-profile users
-- (P2) are reported, not auto-migrated — archive the extra rows manually if
-- any appear. Postgres GUCs cannot be set by PostgREST clients, so the
-- app.role_change_approved escape is not spoofable from the browser.
-- ============================================================================

-- ── PREFLIGHT (read-only; compare counts with C5 after) ─────────────────────

-- P1. e2e accounts + role/verification state (test identities for T section)
SELECT 'P1' AS probe, id, email, role,
       professional_verified, recruiter_verified, active_workspace
FROM public.users
WHERE email LIKE 'e2e-%@directrefer.test' OR role = 'admin'
ORDER BY role, email;

-- P2. users already holding MORE THAN ONE active profile (dual-profile
--     inventory — reported, never auto-fixed)
SELECT 'P2' AS probe, u.id, u.email, u.role,
       (u.js + u.pro + u.rec) AS active_profiles
FROM (
  SELECT u.id, u.email, u.role,
         (SELECT count(*) FROM public.profiles_job_seeker   p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS js,
         (SELECT count(*) FROM public.profiles_professional p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS pro,
         (SELECT count(*) FROM public.profiles_recruiter    p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS rec
  FROM public.users u WHERE u.deleted_at IS NULL
) u
WHERE u.js + u.pro + u.rec > 1;

-- P3. active profile rows that do NOT match users.role (or have none)
SELECT 'P3' AS probe, u.id, u.email, u.role,
       u.js AS js_active, u.pro AS pro_active, u.rec AS rec_active
FROM (
  SELECT u.id, u.email, u.role,
         (SELECT count(*) FROM public.profiles_job_seeker   p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS js,
         (SELECT count(*) FROM public.profiles_professional p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS pro,
         (SELECT count(*) FROM public.profiles_recruiter    p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS rec
  FROM public.users u WHERE u.deleted_at IS NULL
) u
WHERE (u.role = 'job_seeker'   AND u.js <> 1)
   OR (u.role = 'professional' AND u.pro <> 1)
   OR (u.role = 'recruiter'    AND u.rec <> 1)
   OR (u.role = 'admin')  -- admins are not expected to hold a workspace profile
ORDER BY u.role, u.email;

-- P4. profile-table policies BEFORE (B rewrites only INSERT/UPDATE own+admin)
SELECT 'P4' AS probe, tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles_job_seeker','profiles_professional','profiles_recruiter')
ORDER BY tablename, cmd, policyname;

-- P5. open referrals / active applications for the e2e accounts (the E5/E6
--     checks — T3 expects the student to be BLOCKED by an open referral).
--     status::text everywhere: the LIVE referral_status is the v1 'pending'
--     shape (file 44), so a literal the enum lacks must not 22P02 the run.
SELECT 'P5' AS probe, u.email,
       (SELECT count(*) FROM public.referrals r
         WHERE r.deleted_at IS NULL
           AND r.status::text NOT IN ('declined','rejected','closed','expired','hired')
           AND (r.requester_id = u.id OR r.professional_id = u.id)) AS open_referrals,
       (SELECT count(*) FROM public.applications a
         WHERE a.deleted_at IS NULL
           AND a.status::text IN ('submitted','screening','shortlisted','interview','offered')
           AND a.candidate_id = u.id) AS active_applications
FROM public.users u
WHERE u.email LIKE 'e2e-%@directrefer.test'
ORDER BY u.email;
-- EXPECTED: student open_referrals >= 1 (dc301e81 = pending/accepted —
-- T3.1 depends on it); recruiter all 0 (T4.1 depends on it).

-- P5b. live enum shapes (proof of which literals actually exist — this run's
--      P5/E5/E6 no longer depend on it, but the values document the drift)
SELECT 'P5b' AS probe, t.typname,
       string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS enum_values
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
  AND t.typname IN ('referral_status','application_status','user_role')
GROUP BY t.typname
ORDER BY t.typname;

-- P6. profile rows (any state) for the two accounts the T section mutates —
--     T4's restore logic branches on exactly this
SELECT 'P6' AS probe, u.email, 'profiles_job_seeker' AS tbl,
       p.deleted_at IS NOT NULL AS archived, p.user_id IS NOT NULL AS exists_row
FROM public.users u
LEFT JOIN public.profiles_job_seeker p ON p.user_id = u.id
WHERE u.email IN ('e2e-student@directrefer.test','e2e-recruiter@directrefer.test')
UNION ALL
SELECT 'P6', u.email, 'profiles_professional', p.deleted_at IS NOT NULL, p.user_id IS NOT NULL
FROM public.users u
LEFT JOIN public.profiles_professional p ON p.user_id = u.id
WHERE u.email IN ('e2e-student@directrefer.test','e2e-recruiter@directrefer.test')
UNION ALL
SELECT 'P6', u.email, 'profiles_recruiter', p.deleted_at IS NOT NULL, p.user_id IS NOT NULL
FROM public.users u
LEFT JOIN public.profiles_recruiter p ON p.user_id = u.id
WHERE u.email IN ('e2e-student@directrefer.test','e2e-recruiter@directrefer.test')
ORDER BY 2, 3;

-- P7. active_workspace vs users.role mismatches (why the switcher removal in
--     this phase matters: the old guard followed active_workspace, not role)
SELECT 'P7' AS probe, count(*) AS workspace_role_mismatches
FROM public.users
WHERE deleted_at IS NULL
  AND active_workspace IS NOT NULL
  AND CASE active_workspace
        WHEN 'student' THEN 'job_seeker'
        ELSE active_workspace
      END <> role::text;

-- P8. role_change_requests must not exist yet (D creates it)
SELECT 'P8' AS probe,
       to_regclass('public.role_change_requests') IS NULL AS absent_as_expected;

-- ════════════════════════════════════════════════════════════════════════════
-- A. ROLE GUARD — users.role is admin-or-approve-RPC only
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS public.user_role
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT u.role FROM public.users u WHERE u.id = auth.uid() AND u.deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.enforce_role_change_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- set only inside approve_role_change() (transaction-local, not
    -- reachable from PostgREST clients)
    IF current_setting('app.role_change_approved', true) = 'on' THEN
      RETURN NEW;
    END IF;
    -- admin path: the admin Users screen updates users.role directly
    IF auth.uid() IS NOT NULL AND public.is_admin() THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'users.role can only be changed by an admin or through approve_role_change()'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_role_guard ON public.users;
CREATE TRIGGER trg_users_role_guard
  BEFORE UPDATE OF role ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_role_change_guard();

-- ════════════════════════════════════════════════════════════════════════════
-- B. PROFILE RLS — writes role-aware, reads unchanged (decision 2026-12-04)
-- ════════════════════════════════════════════════════════════════════════════

-- job seeker
DROP POLICY IF EXISTS "js_insert_own" ON public.profiles_job_seeker;
DROP POLICY IF EXISTS "js_update_own" ON public.profiles_job_seeker;
CREATE POLICY "js_insert_own"
  ON public.profiles_job_seeker FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.my_role() = 'job_seeker');
CREATE POLICY "js_update_own"
  ON public.profiles_job_seeker FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.my_role() = 'job_seeker');
DROP POLICY IF EXISTS "js_insert_admin" ON public.profiles_job_seeker;
CREATE POLICY "js_insert_admin"
  ON public.profiles_job_seeker FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
-- js_update_admin already exists (v2-schema/rls-policies.sql:158)

-- professional
DROP POLICY IF EXISTS "pro_insert_own" ON public.profiles_professional;
DROP POLICY IF EXISTS "pro_update_own" ON public.profiles_professional;
CREATE POLICY "pro_insert_own"
  ON public.profiles_professional FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.my_role() = 'professional');
CREATE POLICY "pro_update_own"
  ON public.profiles_professional FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.my_role() = 'professional');
DROP POLICY IF EXISTS "pro_insert_admin" ON public.profiles_professional;
CREATE POLICY "pro_insert_admin"
  ON public.profiles_professional FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
-- pro_update_admin already exists (rls-policies.sql:133)

-- recruiter (had NO admin policies at all before this file)
DROP POLICY IF EXISTS "rec_insert_own" ON public.profiles_recruiter;
DROP POLICY IF EXISTS "rec_update_own" ON public.profiles_recruiter;
CREATE POLICY "rec_insert_own"
  ON public.profiles_recruiter FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.my_role() = 'recruiter');
CREATE POLICY "rec_update_own"
  ON public.profiles_recruiter FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.my_role() = 'recruiter');
DROP POLICY IF EXISTS "rec_insert_admin" ON public.profiles_recruiter;
CREATE POLICY "rec_insert_admin"
  ON public.profiles_recruiter FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "rec_update_admin" ON public.profiles_recruiter;
CREATE POLICY "rec_update_admin"
  ON public.profiles_recruiter FOR UPDATE TO authenticated
  USING (public.is_admin());

-- SELECT policies deliberately untouched: authenticated users keep reading
-- other users' profile rows (public profiles, referrals, candidate browsing,
-- message display names). Anon is governed by D3, unchanged here.

-- ════════════════════════════════════════════════════════════════════════════
-- C. ONE ACTIVE PROFILE PER USER (insert + un-archive on all three tables)
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.enforce_single_active_profile()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_expected public.user_role;
  v_actual   public.user_role;
  v_other    text;
BEGIN
  -- fire only on INSERT or on un-archiving (deleted_at NULL-ward transition)
  IF TG_OP = 'UPDATE' AND NOT (NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL) THEN
    RETURN NEW;
  END IF;

  v_expected := CASE TG_TABLE_NAME
    WHEN 'profiles_job_seeker'   THEN 'job_seeker'
    WHEN 'profiles_professional' THEN 'professional'
    WHEN 'profiles_recruiter'    THEN 'recruiter'
  END;

  SELECT role INTO v_actual FROM public.users WHERE id = NEW.user_id;
  IF v_actual IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'single-role: % only accepts users whose role is % (user has %)',
      TG_TABLE_NAME, v_expected, COALESCE(v_actual::text, 'none')
      USING ERRCODE = '42501';
  END IF;

  SELECT t INTO v_other
  FROM (
    SELECT 'profiles_job_seeker' AS t
      FROM public.profiles_job_seeker WHERE user_id = NEW.user_id AND deleted_at IS NULL
    UNION ALL
    SELECT 'profiles_professional'
      FROM public.profiles_professional WHERE user_id = NEW.user_id AND deleted_at IS NULL
    UNION ALL
    SELECT 'profiles_recruiter'
      FROM public.profiles_recruiter WHERE user_id = NEW.user_id AND deleted_at IS NULL
  ) x
  WHERE x.t <> TG_TABLE_NAME
  LIMIT 1;

  IF v_other IS NOT NULL THEN
    RAISE EXCEPTION 'single-role: user already has an active profile in % — one active profile per user', v_other
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_js_single  ON public.profiles_job_seeker;
DROP TRIGGER IF EXISTS trg_js_unarch  ON public.profiles_job_seeker;
CREATE TRIGGER trg_js_single BEFORE INSERT ON public.profiles_job_seeker
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();
CREATE TRIGGER trg_js_unarch BEFORE UPDATE OF deleted_at ON public.profiles_job_seeker
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();

DROP TRIGGER IF EXISTS trg_pro_single ON public.profiles_professional;
DROP TRIGGER IF EXISTS trg_pro_unarch ON public.profiles_professional;
CREATE TRIGGER trg_pro_single BEFORE INSERT ON public.profiles_professional
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();
CREATE TRIGGER trg_pro_unarch BEFORE UPDATE OF deleted_at ON public.profiles_professional
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();

DROP TRIGGER IF EXISTS trg_rec_single ON public.profiles_recruiter;
DROP TRIGGER IF EXISTS trg_rec_unarch ON public.profiles_recruiter;
CREATE TRIGGER trg_rec_single BEFORE INSERT ON public.profiles_recruiter
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();
CREATE TRIGGER trg_rec_unarch BEFORE UPDATE OF deleted_at ON public.profiles_recruiter
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_profile();

-- ════════════════════════════════════════════════════════════════════════════
-- D. role_change_requests (spec columns; own-rows read, admin all)
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.role_change_requests (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  from_role   public.user_role NOT NULL,
  to_role     public.user_role NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','approved','rejected')),
  reviewed_by UUID REFERENCES public.users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_rcr_user_status
  ON public.role_change_requests (user_id, status);
CREATE INDEX IF NOT EXISTS idx_rcr_pending
  ON public.role_change_requests (created_at DESC) WHERE status = 'pending';

ALTER TABLE public.role_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rcr_select_own" ON public.role_change_requests;
CREATE POLICY "rcr_select_own"
  ON public.role_change_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "rcr_admin_all" ON public.role_change_requests;
CREATE POLICY "rcr_admin_all"
  ON public.role_change_requests FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Direct DML denied: requests are created/decided ONLY by the E/F RPCs, so
-- E3-E6 cannot be bypassed by a raw INSERT (RLS has no insert policy for
-- regular users, and the grants below take PostgREST's default away too).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.role_change_requests FROM authenticated;
REVOKE ALL ON public.role_change_requests FROM anon;
GRANT SELECT ON public.role_change_requests TO authenticated;

-- ════════════════════════════════════════════════════════════════════════════
-- E/F. RPCs (SECURITY DEFINER, auth.uid()-bound, admin checks inside)
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.request_role_change(p_to_role public.user_role)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_from public.user_role;
  v_open_refs bigint;
  v_open_apps bigint;
  v_id   uuid;
BEGIN
  -- E1
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  -- E2
  IF p_to_role = 'admin' THEN
    RAISE EXCEPTION 'the admin role cannot be requested — it is granted by an existing admin only';
  END IF;
  SELECT role INTO v_from FROM public.users WHERE id = v_uid AND deleted_at IS NULL;
  IF v_from IS NULL THEN
    RAISE EXCEPTION 'user row not found' USING ERRCODE = '42501';
  END IF;
  -- E3
  IF p_to_role = v_from THEN
    RAISE EXCEPTION 'you already have the % role', v_from;
  END IF;
  -- E4
  IF EXISTS (SELECT 1 FROM public.role_change_requests
              WHERE user_id = v_uid AND status = 'pending') THEN
    RAISE EXCEPTION 'a role change request is already pending — wait for it to be reviewed';
  END IF;
  -- E5 (::text: live enum is the v1 shape — a missing literal must not 22P02)
  SELECT count(*) INTO v_open_refs FROM public.referrals r
   WHERE r.deleted_at IS NULL
     AND r.status::text NOT IN ('declined','rejected','closed','expired','hired')
     AND (r.requester_id = v_uid OR r.professional_id = v_uid);
  IF v_open_refs > 0 THEN
    RAISE EXCEPTION 'you have % open referral(s) — they must reach a terminal state (declined, rejected, closed, expired or hired) before a role change', v_open_refs;
  END IF;
  -- E6
  SELECT count(*) INTO v_open_apps FROM public.applications a
   WHERE a.deleted_at IS NULL
     AND a.status::text IN ('submitted','screening','shortlisted','interview','offered')
     AND a.candidate_id = v_uid;
  IF v_open_apps > 0 THEN
    RAISE EXCEPTION 'you have % active application(s) — they must reach a terminal state before a role change', v_open_apps;
  END IF;

  INSERT INTO public.role_change_requests (user_id, from_role, to_role)
  VALUES (v_uid, v_from, p_to_role)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_role_change(public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_role_change(public.user_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_role_change(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_req      public.role_change_requests%ROWTYPE;
  v_verified boolean;
BEGIN
  -- F: admin-only (this is also why to_role='recruiter' always needs an
  --    admin: this function is the only approval path and it is admin-only)
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'only admins can approve role changes' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.role_change_requests
   WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'role change request % not found', p_request_id;
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'request is already %', v_req.status;
  END IF;

  -- F3: job seeker → professional needs the EXISTING verification
  IF v_req.from_role = 'job_seeker' AND v_req.to_role = 'professional' THEN
    SELECT professional_verified INTO v_verified
      FROM public.users WHERE id = v_req.user_id;
    IF COALESCE(v_verified, false) = false THEN
      RAISE EXCEPTION 'job seeker → professional requires existing verification (professional_verified) first';
    END IF;
  END IF;

  -- F4: transaction-local escape for the role guard (never leaves this RPC's
  -- transaction, unreachable from PostgREST clients)
  PERFORM set_config('app.role_change_approved', 'on', true);

  UPDATE public.users SET role = v_req.to_role WHERE id = v_req.user_id;

  -- archive the OLD role's profile (never delete)
  UPDATE public.profiles_job_seeker
     SET deleted_at = now()
   WHERE user_id = v_req.user_id AND v_req.from_role = 'job_seeker'
     AND deleted_at IS NULL;
  UPDATE public.profiles_professional
     SET deleted_at = now()
   WHERE user_id = v_req.user_id AND v_req.from_role = 'professional'
     AND deleted_at IS NULL;
  UPDATE public.profiles_recruiter
     SET deleted_at = now()
   WHERE user_id = v_req.user_id AND v_req.from_role = 'recruiter'
     AND deleted_at IS NULL;

  -- ensure one ACTIVE profile for the NEW role: reactivate if an archived row
  -- exists, insert only if no row exists at all, do nothing if already active
  IF v_req.to_role = 'job_seeker' THEN
    IF EXISTS (SELECT 1 FROM public.profiles_job_seeker
                WHERE user_id = v_req.user_id AND deleted_at IS NOT NULL) THEN
      UPDATE public.profiles_job_seeker SET deleted_at = NULL
       WHERE user_id = v_req.user_id;
    ELSIF NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker
                       WHERE user_id = v_req.user_id) THEN
      INSERT INTO public.profiles_job_seeker (user_id) VALUES (v_req.user_id);
    END IF;
  ELSIF v_req.to_role = 'professional' THEN
    IF EXISTS (SELECT 1 FROM public.profiles_professional
                WHERE user_id = v_req.user_id AND deleted_at IS NOT NULL) THEN
      UPDATE public.profiles_professional SET deleted_at = NULL
       WHERE user_id = v_req.user_id;
    ELSIF NOT EXISTS (SELECT 1 FROM public.profiles_professional
                       WHERE user_id = v_req.user_id) THEN
      INSERT INTO public.profiles_professional (user_id) VALUES (v_req.user_id);
    END IF;
  ELSIF v_req.to_role = 'recruiter' THEN
    IF EXISTS (SELECT 1 FROM public.profiles_recruiter
                WHERE user_id = v_req.user_id AND deleted_at IS NOT NULL) THEN
      UPDATE public.profiles_recruiter SET deleted_at = NULL
       WHERE user_id = v_req.user_id;
    ELSIF NOT EXISTS (SELECT 1 FROM public.profiles_recruiter
                       WHERE user_id = v_req.user_id) THEN
      INSERT INTO public.profiles_recruiter (user_id) VALUES (v_req.user_id);
    END IF;
  END IF;

  UPDATE public.role_change_requests
     SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   WHERE id = p_request_id;

  RETURN p_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_role_change(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_role_change(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_role_change(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_req public.role_change_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'only admins can reject role changes' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_req FROM public.role_change_requests
   WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'role change request % not found', p_request_id;
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'request is already %', v_req.status;
  END IF;
  UPDATE public.role_change_requests
     SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
   WHERE id = p_request_id;
  RETURN p_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reject_role_change(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_role_change(uuid) TO authenticated;

-- ════════════════════════════════════════════════════════════════════════════
-- POSTCHECK (read-only)
-- ════════════════════════════════════════════════════════════════════════════

-- C1. profile policies after (own INSERT/UPDATE now role-gated; admin has all
--     three tables; SELECT policies unchanged from P4)
SELECT 'C1' AS probe, tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles_job_seeker','profiles_professional','profiles_recruiter')
ORDER BY tablename, cmd, policyname;

-- C2. functions exist with the expected signatures
SELECT 'C2' AS probe, p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('my_role','enforce_role_change_guard',
                    'enforce_single_active_profile','request_role_change',
                    'approve_role_change','reject_role_change')
ORDER BY p.proname;

-- C3. triggers exist (1 on users + 6 on the profile tables)
SELECT 'C3' AS probe, c.relname, t.tgname, p.proname AS fn
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND t.tgname IN ('trg_users_role_guard','trg_js_single','trg_js_unarch',
                   'trg_pro_single','trg_pro_unarch','trg_rec_single','trg_rec_unarch')
ORDER BY c.relname, t.tgname;

-- C4. role_change_requests RLS + grants (SELECT only for authenticated)
SELECT 'C4' AS probe, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'role_change_requests'
ORDER BY cmd, policyname;

SELECT 'C4b' AS probe, grantee, string_agg(privilege_type, ',' ORDER BY privilege_type) AS privs
FROM information_schema.table_privileges
WHERE table_schema = 'public' AND table_name = 'role_change_requests'
  AND grantee IN ('authenticated','anon')
GROUP BY grantee
ORDER BY grantee;

-- C5. data untouched by A-F (compare with P1/P2 counts: same numbers)
SELECT 'C5' AS probe,
       (SELECT count(*) FROM public.users)                        AS users_rows,
       (SELECT count(*) FROM public.profiles_job_seeker)          AS js_rows,
       (SELECT count(*) FROM public.profiles_professional)        AS pro_rows,
       (SELECT count(*) FROM public.profiles_recruiter)           AS rec_rows,
       (SELECT count(*) FROM public.referrals)                    AS referrals_rows,
       (SELECT count(*) FROM public.applications)                 AS applications_rows,
       (SELECT count(*) FROM public.role_change_requests)         AS role_requests_rows;

-- ════════════════════════════════════════════════════════════════════════════
-- T. CONTROLLED TEST — simulates authenticated users via request.jwt.claims
--    (same technique as file 50). Every account mutated here is restored;
--    T6 proves the final state. All T blocks are exception-guarded: if an
--    expectation flips, you get a FAIL/SKIP NOTICE and the file keeps going.
-- ════════════════════════════════════════════════════════════════════════════

-- T1. role self-edit blocked for a non-admin; admin/RPC escape works
SET role authenticated;
SET request.jwt.claims = '{"sub":"824be535-b771-46ad-a04f-ec67033e6677","role":"authenticated"}';

DO $t1$
BEGIN
  UPDATE public.users SET role = 'professional' WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
  RAISE NOTICE 'T1 FAIL: non-admin role self-edit was allowed';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'T1 PASS: role self-edit blocked (42501) — %', SQLERRM;
END
$t1$;

SELECT set_config('app.role_change_approved', 'on', false);
UPDATE public.users SET role = 'professional' WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
UPDATE public.users SET role = 'job_seeker'    WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
SELECT set_config('app.role_change_approved', 'off', false);

SELECT 'T1' AS probe,
       (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677') = 'job_seeker'
         AS escape_path_works_and_restored;

-- T2. profile triggers: role mismatch refused, second active profile refused.
--     Runs as the editor (RESET role) so the TRIGGER is what answers, not RLS.
RESET role;
RESET request.jwt.claims;

DO $t2$
BEGIN
  -- T2a: student row into the professional table → trigger role check
  BEGIN
    INSERT INTO public.profiles_professional (user_id)
    VALUES ('824be535-b771-46ad-a04f-ec67033e6677');
    RAISE NOTICE 'T2a FAIL: wrong-table profile insert allowed';
    DELETE FROM public.profiles_professional
     WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND deleted_at IS NULL;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'T2a PASS: wrong-table insert blocked — %', SQLERRM;
  END;

  -- T2b: temporarily match the role (flagged), then a SECOND active profile
  --      must still be refused because profiles_job_seeker is active
  IF NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker
                  WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
                    AND deleted_at IS NULL) THEN
    RAISE NOTICE 'T2b SKIP: student has no active profiles_job_seeker row to collide with';
  ELSE
    PERFORM set_config('app.role_change_approved', 'on', false);
    UPDATE public.users SET role = 'professional'
     WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
    BEGIN
      INSERT INTO public.profiles_professional (user_id)
      VALUES ('824be535-b771-46ad-a04f-ec67033e6677');
      RAISE NOTICE 'T2b FAIL: second active profile allowed';
      DELETE FROM public.profiles_professional
       WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND deleted_at IS NULL;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'T2b PASS: single active profile enforced — %', SQLERRM;
    END;
    UPDATE public.users SET role = 'job_seeker'
     WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
    PERFORM set_config('app.role_change_approved', 'off', false);
    RAISE NOTICE 'T2b state restored: student role=%',
      (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677');
  END IF;
END
$t2$;

-- T3. request checks as the student: same-role / admin / open-referral must
--     all be refused. The checks raise before any INSERT, so nothing is
--     created on the expected paths; any row created on an unexpected path
--     is removed by the editor cleanup after this block (authenticated has
--     no DELETE here — that REVOKE is part of what section D proved).
SET role authenticated;
SET request.jwt.claims = '{"sub":"824be535-b771-46ad-a04f-ec67033e6677","role":"authenticated"}';

DO $t3$
BEGIN
  BEGIN
    PERFORM public.request_role_change('professional');
    RAISE NOTICE 'T3.1 UNEXPECTED: request created (no open referral?) — editor cleanup below removes it';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'T3.1 PASS: open-referral/request blocked — %', SQLERRM;
  END;
  BEGIN
    PERFORM public.request_role_change('job_seeker');
    RAISE NOTICE 'T3.2 FAIL: same-role request allowed — editor cleanup below removes it';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'T3.2 PASS: same-role request blocked — %', SQLERRM;
  END;
  BEGIN
    PERFORM public.request_role_change('admin');
    RAISE NOTICE 'T3.3 FAIL: admin request allowed — editor cleanup below removes it';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'T3.3 PASS: admin request blocked — %', SQLERRM;
  END;
END
$t3$;

-- editor cleanup of anything T3 unexpectedly created (C5 showed 0 request
-- rows before T, so every pending student row here is T3 residue)
RESET role;
RESET request.jwt.claims;
DELETE FROM public.role_change_requests
 WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND status = 'pending';
DO $$ BEGIN
  RAISE NOTICE 'T3 cleanup: student pending requests now %',
    (SELECT count(*) FROM public.role_change_requests
      WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND status = 'pending');
END $$;

-- T4. full happy path on a clean account (e2e-recruiter → professional):
--     request → duplicate blocked → admin approve → role changed, old profile
--     archived, new profile created → EVERYTHING RESTORED inside this one DO
--     (if any step raises, that sub-transaction rolls back and the block
--     cleans up or exits with zero state left behind). Runs as the editor
--     with claims only: the RPCs are SECURITY DEFINER (auth.uid() comes from
--     the claims), and the restore needs owner rights — role_change_requests
--     has no DELETE for authenticated and profiles_professional has no DELETE
--     policy at all, so restore as authenticated would abort mid-way.
SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

DO $t4$
DECLARE
  v_req uuid;
  v_had_pro_active boolean;
  v_had_pro_archived boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.profiles_professional
                  WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
                    AND deleted_at IS NULL) INTO v_had_pro_active;
  SELECT EXISTS (SELECT 1 FROM public.profiles_professional
                  WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
                    AND deleted_at IS NOT NULL) INTO v_had_pro_archived;

  BEGIN
    v_req := public.request_role_change('professional');
    RAISE NOTICE 'T4.1 PASS: pending request created (%)', v_req;
  EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
    RAISE NOTICE 'T4.1 BLOCKED on this account (%), T4 stops with zero state changed — %',
      'e2e-recruiter', SQLERRM;
    RETURN;
  END;

  BEGIN
    PERFORM public.request_role_change('recruiter');
    RAISE NOTICE 'T4.2 FAIL: duplicate pending request allowed';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'T4.2 PASS: duplicate pending blocked — %', SQLERRM;
  END;

  PERFORM set_config('request.jwt.claims',
    '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}', false);

  BEGIN
    PERFORM public.approve_role_change(v_req);
    RAISE NOTICE 'T4.3 PASS: admin approve succeeded — recruiter role now %',
      (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754');
  EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
    RAISE NOTICE 'T4.3 FAILED: % — RPC rolled back; removing the request row', SQLERRM;
    DELETE FROM public.role_change_requests WHERE id = v_req;
    RETURN;
  END;

  RAISE NOTICE 'T4.4 post-approve: role=%, pro_active=%, rec_active=%, request_status=%',
    (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'),
    EXISTS (SELECT 1 FROM public.profiles_professional
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL),
    EXISTS (SELECT 1 FROM public.profiles_recruiter
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL),
    (SELECT status FROM public.role_change_requests WHERE id = v_req);

  -- ── restore everything (branches match P6's pre-state) ──
  PERFORM set_config('app.role_change_approved', 'on', false);
  UPDATE public.users SET role = 'recruiter'
   WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754';
  PERFORM set_config('app.role_change_approved', 'off', false);

  IF v_had_pro_active THEN
    NULL;                       -- was already active before (pre-existing dual)
  ELSIF v_had_pro_archived THEN
    UPDATE public.profiles_professional SET deleted_at = now()  -- re-archive
     WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
       AND deleted_at IS NULL;
  ELSE
    DELETE FROM public.profiles_professional                     -- T4-created
     WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
       AND deleted_at IS NULL;
  END IF;

  UPDATE public.profiles_recruiter SET deleted_at = NULL         -- un-archive
   WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
     AND deleted_at IS NOT NULL;

  DELETE FROM public.role_change_requests WHERE id = v_req;

  RAISE NOTICE 'T4.5 RESTORED: role=%, rec_active=%, pro_rows=%, requests_for_recruiter=%',
    (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'),
    EXISTS (SELECT 1 FROM public.profiles_recruiter
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL),
    (SELECT count(*) FROM public.profiles_professional
      WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'),
    (SELECT count(*) FROM public.role_change_requests
      WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754');
END
$t4$;

-- T5. approve guards: non-admin denied (42501) and unverified JS→PRO denied.
--     A pending request is fabricated by the editor, exercised, then deleted.
RESET role;
RESET request.jwt.claims;

INSERT INTO public.role_change_requests (user_id, from_role, to_role, status)
VALUES ('824be535-b771-46ad-a04f-ec67033e6677', 'job_seeker', 'professional', 'pending');

SET role authenticated;
SET request.jwt.claims = '{"sub":"824be535-b771-46ad-a04f-ec67033e6677","role":"authenticated"}';

DO $t5$
DECLARE
  v_id uuid;
  v_verified boolean;
BEGIN
  SELECT id INTO v_id FROM public.role_change_requests
   WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND status = 'pending'
   ORDER BY created_at DESC LIMIT 1;

  -- T5a: the requester (non-admin) cannot approve
  BEGIN
    PERFORM public.approve_role_change(v_id);
    RAISE NOTICE 'T5a FAIL: non-admin approved a request';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'T5a PASS: non-admin approve denied (42501)';
  END;

  -- T5b: admin approve of an UNVERIFIED job seeker → professional must fail
  SELECT professional_verified INTO v_verified
    FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
  PERFORM set_config('request.jwt.claims',
    '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}', false);

  IF COALESCE(v_verified, false) THEN
    RAISE NOTICE 'T5b SKIP: student already has professional_verified=true (gate would not apply)';
  ELSE
    BEGIN
      PERFORM public.approve_role_change(v_id);
      RAISE NOTICE 'T5b FAIL: unverified job seeker → professional was approved';
      -- undo the hypothetical failure so the file stays re-runnable
      PERFORM set_config('app.role_change_approved', 'on', false);
      UPDATE public.users SET role = 'job_seeker'
       WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
      PERFORM set_config('app.role_change_approved', 'off', false);
      UPDATE public.profiles_professional SET deleted_at = now()
       WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
         AND deleted_at IS NULL;
    EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
      RAISE NOTICE 'T5b PASS: verification required — %', SQLERRM;
    END;
  END IF;
END
$t5$;

-- restore the editor session, then remove the fabricated request (as the
-- editor — authenticated has no DELETE on this table, by design)
RESET role;
RESET request.jwt.claims;
DELETE FROM public.role_change_requests
 WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
   AND from_role = 'job_seeker' AND to_role = 'professional';
DO $$ BEGIN
  RAISE NOTICE 'T5 cleanup: fabricated request removed; student role=%, requests=%',
    (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677'),
    (SELECT count(*) FROM public.role_change_requests
      WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677');
END $$;

-- T6. zero-residue proof (compare with P1/P6: same roles, no request rows,
--     recruiter profile active again, no stray professional rows)
SELECT 'T6' AS probe,
       (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677')   AS student_role,
       (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754')   AS recruiter_role,
       (SELECT count(*) FROM public.role_change_requests)                                  AS requests_total,
       (SELECT count(*) FROM public.profiles_professional
         WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677')                           AS student_pro_rows,
       (SELECT count(*) FROM public.profiles_professional
         WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
           AND deleted_at IS NULL)                                                          AS recruiter_pro_active,
       EXISTS (SELECT 1 FROM public.profiles_recruiter
                WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
                  AND deleted_at IS NULL)                                                   AS recruiter_profile_active;

-- Expected T6: student_role=job_seeker, recruiter_role=recruiter,
-- requests_total=0, student_pro_rows=0, recruiter_pro_active=false,
-- recruiter_profile_active=true.
