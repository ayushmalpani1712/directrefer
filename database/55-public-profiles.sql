-- ============================================================================
-- 55. PUBLIC PROFILES VIEW — anon reads a safe view, never the users table
-- ============================================================================
-- WHY: logged-out visitors resolve slugs and load the three public profile
--   pages (plus /referral-jobs and the /company/:id head-meta lookup) by
--   reading public.users directly through file 29's 12 column-level grants.
--   This phase moves every logged-out read onto one view and removes ALL
--   direct anon privileges on users (requirement: NO direct anon grant on
--   users), so the anon-safe column set lives in one auditable definition
--   instead of a grant list, and deleted users disappear from public view.
--
-- WHAT IT DOES (order matters — each step is idempotent):
--   PRE   read-only preflight grid captured to a session temp table:
--         required columns present in users (12 + deleted_at), current
--         users policy inventory, anon's current grants (table + column),
--         soft-deleted user count, authenticated baseline, view existence
--   GUARD RAISE if any required column is missing — nothing is created
--   1     DROP VIEW IF EXISTS public.public_profiles
--   2     CREATE VIEW public.public_profiles AS the 12 audited safe columns
--         FROM public.users WHERE deleted_at IS NULL
--         (schema.sql:73-119 verified: every column exists; users has no
--         password/token columns — auth lives in Supabase auth schema)
--   3     REVOKE ALL on the view from anon/authenticated/service_role, then
--         GRANT SELECT only — the view is read-only for everyone
--   4     REVOKE ALL on users from anon + a loop that clears any remaining
--         column-level SELECT (belt and braces: revoke-all is documented to
--         take column grants with it, the loop proves it)
--   5     NOTIFY pgrst, 'reload schema'
--   POST  postcheck rows appended to the same temp table:
--         view columns = exactly the 12 (none sensitive), anon has zero
--         privileges on users, anon/authenticated/service_role can SELECT
--         the view, authenticated still SELECTs users (unchanged), view
--         definition carries deleted_at IS NULL, users policies unchanged
--
-- WHY THIS ORDER: the view is created and granted BEFORE anon's users
--   access is revoked, so no intermediate state ever leaves logged-out
--   pages without an answer (each editor statement autocommits).
--
-- SAFETY NOTES:
--   - anon currently holds INSERT/UPDATE/DELETE grants on users (Supabase
--     default privileges), but they are inert: the INSERT/UPDATE policy
--     quals reference is_admin(), whose EXECUTE anon lacks, so planning
--     fails first (verified by REST probes 2026-12-05: 42501 "permission
--     denied for function is_admin"; DELETE on a nil uuid returned 204 /
--     0 rows). Revoking them changes no working flow — signup and all
--     writes run as authenticated — so this is regression-free.
--   - authenticated keeps its table-level SELECT on users; RLS policies
--     on users are not touched (file 29 inventory stays intact).
--   - profiles_* tables and their file-30 anon grants are untouched.
--
-- DEPENDENCY: run after 29 (anon column grants), 30 (profiles grants),
--   52 (single-role). Safe to re-run: preflight then shows the post-state.
--
-- EXPECTED RESULT (one grid, 17 rows — PRE first, then POST):
--   PRE  users_required_columns_missing  NONE
--   PRE  users_policies                  users_delete_merged[DELETE],
--                                        users_insert_merged[INSERT],
--                                        users_select_public[SELECT],
--                                        users_update_merged[UPDATE]
--   PRE  anon_users_table_grants         SELECT, INSERT, UPDATE, DELETE
--   PRE  anon_users_column_select_count  12
--   PRE  users_soft_deleted_count        <count> (info for file 56)
--   PRE  authenticated_users_select      true
--   PRE  public_profiles_exists_before   false (true on re-run)
--   POST view_columns                   id, full_name, slug, avatar_url,
--                                        city, state, country, linkedin,
--                                        banner_theme, verified,
--                                        professional_verified,
--                                        work_email_verified
--   POST view_forbidden_columns          NONE
--   POST anon_users_table_grants         NONE
--   POST anon_users_column_select_count  0
--   POST anon_view_select                true
--   POST authenticated_users_select      true
--   POST authenticated_view_select       true
--   POST service_role_view_select        true
--   POST view_deleted_filter             true
--   POST users_policies                  unchanged from PRE
--   Anything else = report it as-is.
-- ============================================================================

CREATE TEMP TABLE IF NOT EXISTS t_checks (step text, check_name text, actual text, expected text);
TRUNCATE t_checks;

-- ── PREFLIGHT (read-only) ───────────────────────────────────────────────────

INSERT INTO t_checks
SELECT 'PRE', 'users_required_columns_missing',
       coalesce((SELECT string_agg(req.col, ', ' ORDER BY req.col)
                   FROM (VALUES ('id'), ('full_name'), ('slug'), ('avatar_url'),
                                ('city'), ('state'), ('country'), ('linkedin'),
                                ('banner_theme'), ('verified'), ('professional_verified'),
                                ('work_email_verified'), ('deleted_at')) AS req(col)
                  WHERE NOT EXISTS (
                        SELECT 1 FROM information_schema.columns ic
                         WHERE ic.table_schema = 'public'
                           AND ic.table_name   = 'users'
                           AND ic.column_name  = req.col)), 'NONE'),
       'NONE (12 view columns + deleted_at exist in schema.sql)';

INSERT INTO t_checks
SELECT 'PRE', 'users_policies',
       coalesce((SELECT string_agg(policyname || '[' || cmd || ']', ', ' ORDER BY policyname)
                   FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'users'), 'NONE'),
       'unchanged by this file (file 29 inventory)';

INSERT INTO t_checks
SELECT 'PRE', 'anon_users_table_grants',
       coalesce((SELECT string_agg(privilege_type, ', ' ORDER BY privilege_type)
                   FROM information_schema.role_table_grants
                  WHERE grantee = 'anon'
                    AND table_schema = 'public'
                    AND table_name = 'users'), 'NONE'),
       'removed by this file (POST must show NONE)';

INSERT INTO t_checks
SELECT 'PRE', 'anon_users_column_select_count',
       count(*)::text,
       '0 after this file'
  FROM pg_attribute a
 WHERE a.attrelid = 'public.users'::regclass
   AND a.attnum > 0 AND NOT a.attisdropped
   AND has_column_privilege('anon', 'public.users', a.attname, 'SELECT');

INSERT INTO t_checks
SELECT 'PRE', 'users_soft_deleted_count',
       count(*)::text,
       'info: file 56 uses one id if > 0, else SKIPs the deleted-user check'
  FROM public.users
 WHERE deleted_at IS NOT NULL;

INSERT INTO t_checks
SELECT 'PRE', 'authenticated_users_select',
       has_table_privilege('authenticated', 'public.users', 'SELECT')::text,
       'true (must stay true — POST)';

INSERT INTO t_checks
SELECT 'PRE', 'public_profiles_exists_before',
       (to_regclass('public.public_profiles') IS NOT NULL)::text,
       'false on first run (true on an idempotent re-run)';

-- ── GUARD: refuse to proceed if the schema drifted ──────────────────────────

DO $guard$
DECLARE
  v_missing text;
BEGIN
  SELECT string_agg(req.col, ', ' ORDER BY req.col)
    INTO v_missing
    FROM (VALUES ('id'), ('full_name'), ('slug'), ('avatar_url'),
                 ('city'), ('state'), ('country'), ('linkedin'),
                 ('banner_theme'), ('verified'), ('professional_verified'),
                 ('work_email_verified'), ('deleted_at')) AS req(col)
   WHERE NOT EXISTS (
         SELECT 1 FROM information_schema.columns ic
          WHERE ic.table_schema = 'public'
            AND ic.table_name   = 'users'
            AND ic.column_name  = req.col);
  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'ABORT: public.users is missing required column(s): %', v_missing;
  END IF;
END
$guard$;

-- ── 1 + 2. the view ─────────────────────────────────────────────────────────

DROP VIEW IF EXISTS public.public_profiles;

CREATE VIEW public.public_profiles AS
SELECT id,
       full_name,
       slug,
       avatar_url,
       city,
       state,
       country,
       linkedin,
       banner_theme,
       verified,
       professional_verified,
       work_email_verified
  FROM public.users
 WHERE deleted_at IS NULL;

-- ── 3. view privileges: read-only for everyone, SELECT for anon ─────────────

REVOKE ALL ON public.public_profiles FROM anon, authenticated, service_role;
GRANT SELECT ON public.public_profiles TO anon, authenticated, service_role;

-- ── 4. no direct anon privilege on users remains ────────────────────────────

REVOKE ALL ON public.users FROM anon;

DO $revloop$
DECLARE
  v_col text;
BEGIN
  FOR v_col IN
    SELECT a.attname
      FROM pg_attribute a
     WHERE a.attrelid = 'public.users'::regclass
       AND a.attnum > 0 AND NOT a.attisdropped
       AND has_column_privilege('anon', 'public.users', a.attname, 'SELECT')
  LOOP
    EXECUTE format('REVOKE SELECT (%I) ON public.users FROM anon', v_col);
  END LOOP;
END
$revloop$;

-- ── 5. reload PostgREST's schema cache ──────────────────────────────────────

NOTIFY pgrst, 'reload schema';

-- ── POSTCHECK ───────────────────────────────────────────────────────────────

INSERT INTO t_checks
SELECT 'POST', 'view_columns',
       coalesce((SELECT string_agg(column_name, ', ' ORDER BY ordinal_position)
                   FROM information_schema.columns
                  WHERE table_schema = 'public'
                    AND table_name = 'public_profiles'), 'MISSING'),
       'id, full_name, slug, avatar_url, city, state, country, linkedin, banner_theme, verified, professional_verified, work_email_verified';

INSERT INTO t_checks
SELECT 'POST', 'view_forbidden_columns',
       coalesce((SELECT string_agg(column_name, ', ' ORDER BY column_name)
                   FROM information_schema.columns
                  WHERE table_schema = 'public'
                    AND table_name = 'public_profiles'
                    AND column_name IN ('email', 'mobile', 'work_email', 'id_card_url',
                                        'work_verification_method', 'role', 'status',
                                        'active_workspace', 'password', 'token', 'api_key',
                                        'last_login_at', 'created_at', 'updated_at',
                                        'email_verified', 'recruiter_verified',
                                        'terms_accepted_at', 'privacy_accepted_at',
                                        'marketing_consent', 'data_retention_until',
                                        'banner_gradient')), 'NONE'),
       'NONE (no email/mobile/tokens/password/PII-state columns)';

INSERT INTO t_checks
SELECT 'POST', 'anon_users_table_grants',
       coalesce((SELECT string_agg(privilege_type, ', ' ORDER BY privilege_type)
                   FROM information_schema.role_table_grants
                  WHERE grantee = 'anon'
                    AND table_schema = 'public'
                    AND table_name = 'users'), 'NONE'),
       'NONE (no direct anon grant on users)';

INSERT INTO t_checks
SELECT 'POST', 'anon_users_column_select_count',
       count(*)::text,
       '0'
  FROM pg_attribute a
 WHERE a.attrelid = 'public.users'::regclass
   AND a.attnum > 0 AND NOT a.attisdropped
   AND has_column_privilege('anon', 'public.users', a.attname, 'SELECT');

INSERT INTO t_checks
SELECT 'POST', 'anon_view_select',
       has_table_privilege('anon', 'public.public_profiles', 'SELECT')::text,
       'true';

INSERT INTO t_checks
SELECT 'POST', 'authenticated_users_select',
       has_table_privilege('authenticated', 'public.users', 'SELECT')::text,
       'true (unchanged)';

INSERT INTO t_checks
SELECT 'POST', 'authenticated_view_select',
       has_table_privilege('authenticated', 'public.public_profiles', 'SELECT')::text,
       'true (repointed auth paths resolve slugs through the view)';

INSERT INTO t_checks
SELECT 'POST', 'service_role_view_select',
       has_table_privilege('service_role', 'public.public_profiles', 'SELECT')::text,
       'true';

INSERT INTO t_checks
SELECT 'POST', 'view_deleted_filter',
       (SELECT (definition LIKE '%deleted_at IS NULL%')::text
          FROM pg_views
         WHERE schemaname = 'public'
           AND viewname = 'public_profiles'),
       'true';

INSERT INTO t_checks
SELECT 'POST', 'users_policies',
       coalesce((SELECT string_agg(policyname || '[' || cmd || ']', ', ' ORDER BY policyname)
                   FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'users'), 'NONE'),
       'unchanged from PRE';

-- ── ONE result set: preflight + postcheck ───────────────────────────────────

SELECT step, check_name, actual, expected
  FROM t_checks
 ORDER BY CASE step WHEN 'PRE' THEN 0 ELSE 1 END, check_name;
