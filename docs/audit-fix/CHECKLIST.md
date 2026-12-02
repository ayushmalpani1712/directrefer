# Audit Fix — Checklist

**Created:** 2026-11-29
**Statuses:** NOT STARTED / PROBE PENDING / UNVERIFIED-NEEDS-SQL / BLOCKED / VERIFIED
**Only VERIFIED counts as done.** Update this file every phase. Evidence = exact check run.

## Navigation (N)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| N1 | `/job-seeker/job` links → `/jobs/:id` | VERIFIED | grep `job-seeker/job/` in src = 0 hits; `/jobs/${` present at Applications.tsx:239 + StudentDashboard.tsx:74/278/384/532; route App.tsx:289 | src/pages/Applications.tsx, src/pages/StudentDashboard.tsx, src/App.tsx |
| N2 | talent-search → `/professional/talent` | VERIFIED | grep `talent-search` in src = 0 hits; links at ProfessionalDashboard.tsx:198/300 + CommandPaletteInner.tsx:33/41; route App.tsx:323 | src/pages/ProfessionalDashboard.tsx, src/components/CommandPaletteInner.tsx, src/App.tsx |
| N3 | `/admin/dashboard` → `/admin/overview` | VERIFIED | grep `/admin/dashboard` in src = 0 hits; CommandPaletteInner.tsx:47 → `/admin/overview`; App.tsx:339-340 index→`overview` child route | src/components/CommandPaletteInner.tsx, src/App.tsx |
| N4 | recruiter Applications link → `/recruiter/jobs` | VERIFIED | grep `recruiter/applications` in src = 0 hits; layout.tsx:109 `href: '/recruiter/jobs'` | src/components/layout.tsx |
| N5 | MyReferrals routed at `/job-seeker/referrals` | VERIFIED | App.tsx:79 lazy import + App.tsx:316 route (RequireRole student/admin); live UI 2026-11-29 prod rendered "My Referrals" page | src/App.tsx, src/pages/MyReferrals.tsx |

## Schema drift (S) — SQL 28/28b written; awaiting user run

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| S1 | jobs status/expires_at | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S2 | applications resume_url/notes | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S3 | announcements | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S4 | screening tables | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S5 | capacities | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S6 | notification_preferences | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S7 | error_logs | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S8 | matches | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S9 | profile_history | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S10 | trust_score_adjustments | UNVERIFIED-NEEDS-SQL | — | database/28-fix-live-schema-drift.sql |
| S11 | stage/status sync trigger | UNVERIFIED-NEEDS-SQL | — | database/28b-jobs-stage-status-sync.sql, database/28d-jobs-status-transition.sql |
| S12 | smoke-test script | UNVERIFIED-NEEDS-SQL | — | database/28-postcheck.sql |

## Critical (C)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| C1 | onboarding 404 `/undefined/professionals` | VERIFIED | **Browser test on deployed `0f8935b` (2026-12-01)**: logged in as `e2e-student` (`user_metadata.role = job_seeker` — the exact trigger value), cleared `onboarding_dismissed`, stepped the onboarding dialog through → navigated to `/job-seeker/professionals` (was `/undefined/professionals`), page rendered "Find Professionals" with 6 professionals, 0 console errors. Root fix: `toRouteRole()` (ROUTE_ROLE_MAP + fallback `'student'`) in src/data/constants.ts makes `ROLE_ROUTE[role]` total; OnboardingOverlay.tsx:109 uses it instead of raw `user_metadata.role` cast | src/components/OnboardingOverlay.tsx, src/data/constants.ts |
| C2 | 8 missing tables (job_alerts, password_history, session_invalidations, suspicious_activity, company_members, screening_references, referral_incentives, connection_stats) + misleading "V2 Migration Status" banner | UNVERIFIED-NEEDS-SQL (tables) / NOT STARTED (banner) | User-pasted Q5 2026-11-29: all 8 rows table_exists=false → migration-36-features.sql never applied; fix = run that file (guarded SQL), postcheck pending | v2-schema/migration-36-features.sql, src/pages/Settings.tsx |
| C3 | own sent messages invisible until reload | VERIFIED | **Browser test on deployed `0f8935b` (2026-12-01), two accounts in two tabs**: (1) single source — Messages.tsx now renders AppContext `conversations`; local state + its duplicate realtime handler + useAuth removed; (2) sender immediate — sent marker, bubble present with 0 reloads; (3) dedupe — sender bubble count stayed 1 through the echo window and after a fresh-document reload (row persisted exactly once, optimistic `mm-` id swapped for the real id); (4) recipient realtime — professional tab with the conversation open received the student's message without any reload (0 → 1), then stayed 1 (no echo duplicate); AppContext handler dedupes by id, own messages don't bump unread; 0 state-related console errors (only pre-existing 400 on `profiles_professional?on_conflict=user_id`, unrelated) | src/pages/Messages.tsx, src/context/AppContext.tsx |
| C4 | delete account fails and partially deletes | VERIFIED | **SQL + UI both proven**: gates P2=0 UNCOVERED (36 FK rows), P9=0 rules, P8=authenticated/anon=false; functional test = HTTP 200 counts `{auth.users:1, public.users:1, profiles_job_seeker:1, 30×0, all .nulled:0}`, relogin=400, student-view `[]`, anon rpc=401 42501; **deployed `eb69e94` (Vercel Ready) + browser UI test PASS**: throwaway signup → Settings → Security → Delete account → alertdialog → Delete → success toast → redirect `/login`; post-probes: relogin=400, users row=[], localStorage auth keys=0; only console entry = benign 403 on `logout?scope=global` (auth user already gone; swallowed by `.catch`, no user-visible impact) | database/31-delete-account-rpc.sql, database/31-delete-account-preflight.sql, database/31-delete-account-postcheck.sql, src/pages/Settings.tsx, docs/audit-fix/CHECKLIST.md | **functional test attempt 2 = SAFE FAIL at the gate (correct behaviour)**: HTTP400 `P0001 Deletion blocked: matches.professional_id references users but is not in the delete_my_account lists` — raised in validation before any DELETE (probes: relogin OK, users row + profile intact, zero damage); root cause = live schema drift: that FK is NO ACTION live while v2-schema/schema.sql:564 declares ON DELETE SET NULL; all 38 (table,column) pairs REST-probed live → 0 column mismatches (7 tables absent = migration-36, skipped by to_regclass guard) so steps 5/6 are clear; fixes this round: +matches.professional_id nullify pair (31 delete + 7 nullify), validator now collects ALL uncovered FKs into ONE exception (no more one-at-a-time), preflight P2/P4 + postcheck PC3 pair lists synced (were stale — missing 5 nullify pairs), preflight gains P9 pg_rules probe (state_history DO INSTEAD NOTHING rule would silently no-op its nullify → predict 23503 at step 7) + P4 is_nullable column; **preflight gates PASSED**: P2 = zero UNCOVERED (36 FK rows: all auto/covered; matches.professional_id = covered-nullify, on_delete=a) + P9 = 0 rows (no DO INSTEAD NOTHING rules live → state_history nullify-swallow concern retired; state_history.changed_by has no FK constraint to users so the validator never sees it and step 6 UPDATE runs unguarded-by-FK but rule-free) + P8 = authenticated:true/anon:false/service_role:true; **functional test attempt 3 = PASS (RPC verified end-to-end)**: install attempt 3 (collect-all validator + matches pair) ran clean (Success through NOTIFY, PC5=function_visible=true); REST `POST /rest/v1/rpc/delete_my_account` as the audit account → HTTP 200 with counts `{auth.users:1, public.users:1, profiles_job_seeker:1, …30×0, matches.professional_id.nulled:0, state_history.changed_by.nulled:0}` → full account graph deleted atomically; post-probes: relogin=400 "Invalid login credentials", student-view users row=[], anon-only rpc call=401 42501 permission denied (grant matrix holds); gates that preceded it: P2=0 UNCOVERED (36 FK rows all auto/covered), P9=0 rows (no DO INSTEAD NOTHING rules live), P8=authenticated/anon=false; **remaining for VERIFIED: commit+deploy approval for src/pages/Settings.tsx → browser UI test of the Settings delete flow** | database/31-delete-account-rpc.sql, database/31-delete-account-preflight.sql, database/31-delete-account-postcheck.sql, docs/audit-fix/CHECKLIST.md |
| C5 | false "Failed to submit application" (state_history) | VERIFIED | **Table side**: preflight → fix → postcheck chain — root cause `state_history.to_state NOT NULL` with no default (23502 on every client insert); `DROP NOT NULL` applied (postcheck `to_state null=YES`), grants/RLS unchanged, exactly the 2 baseline policies; cleanup file 34 removed a redundant policy my guard typo created (polcmd 'i' vs real 'a'), guard corrected so the fix is re-runnable. **Client side browser test on `0f8935b` (2026-12-01)**: throwaway account → job detail → Apply via DirectRefer → success toast "Application submitted!" (type=success), button → "Application Submitted", **no false failure toast**, 0 console errors; read-only REST probe found the `state_history` row 0.33s after the application with correct columns (`field=status, new_value=submitted, changed_by=<candidate>`); createApplication try/catches the transition (console.error + logClientError + toast.warning only on real history failure); throwaway account then deleted via Settings (success toast, relogin 400, 0 auth keys — C4 flow re-exercised clean) | src/lib/v2/applications.ts, src/context/AppContext.tsx, database/33-state-history-preflight.sql, database/33-state-history-insert-fix.sql, database/33-state-history-postcheck.sql, database/34-drop-redundant-insert-policy.sql |
| C6 | job bookmarking not persisting | VERIFIED | **SQL chain + browser test (2026-12-01/02)**: 36-create ran (postcheck PC5: `job_bookmarks.user_id → users` confdeltype `c` auto → delete-account unblocked); live REST — insert → 201, duplicate → 409/23505 (`job_bookmarks_user_job_key`), anon GET → 401/42501, DELETE → 204; **browser (localhost dev, professional session)**: Browse Jobs toggle → POST 201 + toast "Job bookmarked", toggle again → DELETE 204 + toast "Bookmark removed", re-bookmark → reload → icon renders `lucide-bookmark-check fill-primary` (state re-fetched from DB = persists across refresh); GET error paths now checked (RecruiterJobs/JobDetail read `error` before optimistic update) | src/pages/RecruiterJobs.tsx, src/pages/JobDetail.tsx, database/36-job-bookmarks-preflight.sql, database/36-job-bookmarks-create.sql, database/36-job-bookmarks-postcheck.sql |
| C7 | "View Details" dead | VERIFIED | **Browser test (localhost dev)**: `/professional/browse-jobs` → click "View Details" → URL changed to `/jobs/738b696a-4cd8-4ed9-bd34-c7d46717a5dc`, job page rendered (title/company/deadline) — was URL-unchanged on repro 2026-12-01. Root fix: removed `onClick={(e) => e.preventDefault()}` from the View Details button; the card is a `<Link to={/jobs/${j.id}}>` (RecruiterJobs.tsx:172) so the click now bubbles to navigation. Repo-wide grep of the same pattern reported, not fixed: intentional `preventRemaining` action buttons = RecruiterJobs 234 (bookmark), 795/804 (pause/delete), FindProfessionals 85/175 (action buttons inside links); no-op `preventDefault` divs = RecruiterJobs 177 (company chip wrapper), ProfessionalDashboard 285/288 — out of C7 scope | src/pages/RecruiterJobs.tsx |
| C8 | other party not notified on referral accept | VERIFIED | **SQL chain (4 files, all user-run) + REST + browser (2026-12-01/02)**: (1) 37-function ran — `notify_user(uuid,text,text,text,text,uuid)` SECURITY DEFINER, `SET search_path = public, pg_temp`, REVOKE PUBLIC/anon + GRANT authenticated (postcheck PC2 `proacl={authenticated=X}`); RLS untouched — direct cross-user INSERT still 403/42501, preflight P5/PC5 = single INSERT policy TO {authenticated} byte-identical; (2) **two live-schema drifts found & fixed that broke every notification write**: 38 added missing `notifications.entity_type/entity_id` (repo schema.sql:773-774, migrate-v1-to-v2.sql:132-133 never applied — without them every `notify_user` call 42703'd), 39 converted live-only enum `notification_type` → text per repo schema.sql:765 (client sends `referral_submitted`/`application_submitted`/dynamic `referral_${status}` — all 22P02 before); (3) REST proofs — positive rpc → 200 uuid, recipient sees row with `entity_type='referral'`+`entity_id`, negatives denied (no-entity → P0001, non-party → P0001, anon → 42501), 40/41 cleaned all probe rows (table 0 rows); (4) **browser test**: e2e referral flipped accepted→pending, UI Accept clicked → POST `/rpc/notify_user` **200** + toast "Accepted E2E Test Student — they'll be notified", student's bell got "Referral Accepted" row (entity-linked), referral restored to `accepted`, 0 notification console errors; failure path in code = `if (error)` → `console.error` + `logClientError` + `toast.warning` **before** any user-visible accept state, and `notifyUser` runs after `updateReferralStatus` — accept never blocked | src/context/AppContext.tsx, src/lib/notifications.ts, src/lib/v2/api.ts, database/37-notify-user-preflight.sql, database/37-notify-user-function.sql, database/37-notify-user-postcheck.sql, database/38-notifications-entity-columns.sql, database/38-notifications-entity-postcheck.sql, database/39-notifications-type-text.sql, database/39-notifications-type-text-postcheck.sql, database/40-cleanup-probe-rows.sql, database/41-cleanup-c8-test-rows.sql |
| C9 | "Failed to auto-award incentive" | NOT STARTED | — | src/components/ReferralInbox.tsx, src/lib/incentives.ts |
| C10 | 400 on recruiter/professional login (company_name NOT NULL) | VERIFIED | **SQL chain + browser (2026-12-01/02)**: repro 2026-12-01 = POST `profiles_professional?on_conflict=user_id` → 400/23502 `null value in column "company_name"` (row existed); fix chose **column default** (repo schema.sql:162/163/311 has both columns nullable-with-default; bootstrap upsert legitimately sends only `user_id`; multiple independent writers; SET DEFAULT doesn't loosen NOT NULL — explicit NULL still rejected): 35-default ran → postcheck PC3 caught residual `job_title` NOT NULL-no-default on BOTH profile tables → 35b added `job_title SET DEFAULT ''` (0/0 NULLs, no rows rewritten); **browser proof (localhost dev, professional login)**: the exact reproducing call `POST profiles_professional?on_conflict=user_id` → **201** (`preference-applied: resolution=ignore-duplicates`), 100 requests on login/dashboard/reload with **zero 4xx/5xx**; client unchanged — fix is server-side (AppContext upserts at 374/391/398 untouched) | src/context/AppContext.tsx (unchanged; fix landed in database/35-company-name-default.sql, database/35b-job-title-default.sql + postchecks) |

## Notable (X)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| X1 | referral requests blocked (trust tier unverified, stale trust_scores) | NOT STARTED | — | src/pages/RequestReferral.tsx, src/lib/v2/trust-score.ts |
| X2 | profile_drafts autosave 400 | NOT STARTED | — | src/hooks/useProfileDraft.ts |
| X3 | .single() 406 noise | NOT STARTED | — | src/lib/v2/* |
| X4 | no desktop Publish for Draft jobs | NOT STARTED | — | src/pages/RecruiterJobs.tsx |
| X5 | My Referrals row vanishes | NOT STARTED | — | src/pages/MyReferrals.tsx |

## Minor (M)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| M1 | "No requested requests" copy | NOT STARTED | — | src/components/ReferralInbox.tsx |
| M2 | job-alerts raw slug heading | NOT STARTED | — | src/pages/JobAlerts.tsx |
| M3 | login needs role click before Sign in enables | NOT STARTED — ASK user, do not change | — | src/pages/Login.tsx |
| M4 | message copy "Failed to copy" toast | NOT STARTED | — | src/pages/Messages.tsx |
| M5 | message delete blocked by RLS | NOT STARTED | — | src/pages/Messages.tsx |
| M6 | unlabeled icon buttons | NOT STARTED | — | src/pages/RecruiterJobs.tsx |
| M7 | "Request Referral" from a job doesn't preselect it | NOT STARTED | — | src/pages/JobDetail.tsx |
| M8 | dead code (passwordHistory, sessionInvalidation, suspiciousActivity, CompanyTeam, IncentiveTracker) | NOT STARTED — ASK user per item: wire or leave | — | src/lib/passwordHistory.ts, src/lib/sessionInvalidation.ts, src/lib/suspiciousActivity.ts, src/components/CompanyTeam.tsx, src/components/IncentiveTracker.tsx |

## Roles / security (R)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| R1 | one role per user in DB | NOT STARTED | — | — |
| R2 | route guards redirect to own dashboard | NOT STARTED | — | src/App.tsx |
| R3 | admin sees all three profiles | NOT STARTED | — | — |
| R4 | role-change request flow replaces instant workspace switcher | NOT STARTED | — | — |
| R5 | anon public profiles via safe view, no email/mobile | NOT STARTED | — | — |
| R6 | users.role not self-editable | NOT STARTED | — | — |

## UI (U)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| U1 | mobile responsive (360-430px) | NOT STARTED | — | — |

## Cleanup (T)

| ID | Item | Status | Evidence | Files |
|---|---|---|---|---|
| T1 | test data list | NOT STARTED | — | — |
