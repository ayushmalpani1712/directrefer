-- ============================================================================
-- 57. ADMIN ACCESS DIAGNOSIS — why the owner cannot see the admin page
-- ============================================================================
-- WHY: the owner reports /admin is unreachable. The client chain is:
--   RequireAuth (user present; emailVerified is useState(true) and never
--     updated, so the /verify-email redirect cannot fire) →
--   RequireRole (role comes from users.role via AppContext; role==='admin'
--     passes to AdminShell, anything else redirects to ROLE_ROUTE[role]) →
--   sidebar "Admin Panel" link (layout.tsx) renders only when role==='admin'.
--   So every failure mode traces to the owner's public.users row (role /
--   presence / deleted_at) or to admin RLS (is_admin() requires role='admin'
--   AND deleted_at IS NULL).
--
-- READ-ONLY: SELECTs + one temp evidence table. No writes, no role changes,
--   no grants touched.
--
-- WHAT IT REPORTS:
--   D1 one row per public.users account — find the owner's row by email;
--      role / email_verified / deleted_at are exactly what the client reads
--   D2 effective admins (is_admin() semantics: role='admin' AND deleted_at
--      IS NULL) — the accounts that legitimately see /admin
--   D3 phantom admins (role='admin' but deleted_at set): RequireRole may
--      still pass if AppContext reads the row, yet every admin RLS check
--      fails (is_admin() = false) → admin pages would open empty/403
--   D4 accounts that exist in auth.users but have NO public.users row —
--      AppContext then falls back to signup metadata role (never 'admin')
--   D5 open role_change_requests (note: request_role_change('admin') is
--      rejected by design — file 52 E2: admin is granted, never requested)
--
-- DEPENDENCY: none. Safe to re-run any time; idempotent (temp table
--   recreated each run).
--
-- EXPECTED RESULT (one grid, report as-is):
--   D1  <one row per account: email | id=... | role=... | ...>
--   D2  <count + emails>, or "NONE" = no account passes is_admin()
--   D3  NONE
--   D4  NONE
--   D5  NONE (or the open request rows)
-- Interpretation: if the owner's D1 row shows a role other than 'admin',
-- or their row is absent from D1/D2, that is the root cause — the fix is a
-- direct grant using the file-52 bypass (app.role_change_approved='on'),
-- written as a separate user-run file after this diagnosis.
-- ============================================================================

CREATE TEMP TABLE IF NOT EXISTS t_diag (check_name text, actual text, detail text);
TRUNCATE t_diag;

-- D1: every account, with the exact fields the client reads
INSERT INTO t_diag
SELECT 'D1_account',
       u.email,
       'id=' || u.id
         || ' | role=' || u.role
         || ' | email_verified=' || u.email_verified::text
         || ' | deleted_at=' || coalesce(u.deleted_at::text, 'null')
         || ' | full_name=' || coalesce(u.full_name, '?')
  FROM public.users u
 ORDER BY u.created_at;

-- D2: accounts that pass is_admin() today
INSERT INTO t_diag
SELECT 'D2_effective_admins',
       count(*)::text,
       coalesce(string_agg(u.email, ', ' ORDER BY u.created_at),
                'NONE — no account passes is_admin(); /admin must redirect for everyone')
  FROM public.users u
 WHERE u.role = 'admin'
   AND u.deleted_at IS NULL;

-- D3: role says admin but the row is soft-deleted (is_admin() = false)
INSERT INTO t_diag
SELECT 'D3_phantom_admins_deleted',
       count(*)::text,
       coalesce(string_agg(u.email, ', ' ORDER BY u.created_at), 'NONE')
  FROM public.users u
 WHERE u.role = 'admin'
   AND u.deleted_at IS NOT NULL;

-- D4: auth accounts with no public.users row at all
INSERT INTO t_diag
SELECT 'D4_auth_without_user_row',
       count(*)::text,
       coalesce(string_agg(a.email, ', ' ORDER BY a.created_at), 'NONE')
  FROM auth.users a
 WHERE NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = a.id);

-- D5: pending role-change requests (admin cannot be requested anyway)
INSERT INTO t_diag
SELECT 'D5_open_role_requests',
       count(*)::text,
       coalesce(string_agg(r.to_role::text || ' (from ' || r.from_role::text || ')', ', '),
                'NONE')
  FROM public.role_change_requests r
 WHERE r.status = 'pending';

-- ONE result set
SELECT check_name, actual, detail
  FROM t_diag
 ORDER BY check_name, actual;
