# Audit Fix — Progress Log

**Date:** 2026-09-22
**Scope:** Full audit of broken routes, links, and API queries in DirectRefer.
**Status:** Batches 1-3 implemented and gated. Review pass complete (R1-R7).
**Nothing committed, pushed, or deployed. No SQL executed against any database.**

---

## Decisions (locked)

### Decision 1 — Orphan `MyReferrals` page
**Chosen: Route it at `/job-seeker/referrals`.**
`src/pages/MyReferrals.tsx` is a fully built student referral-tracking page
(pipeline tracker, CSV export) that was never imported in `App.tsx`. Routing it
fixes both the orphan file and the command palette's dead student "Referrals"
link in one move.

### Decision 2 — Recruiter Applications link
**Chosen: Retarget link to `/recruiter/jobs`.**
`layout.tsx` linked to `/recruiter/applications`, which is not a URL —
Applications is a non-URL-driven tab inside `/recruiter/jobs`
(`<Tabs defaultValue="jobs">`). Simple, zero-risk one-line retarget.

### Decision 3 — Public profile access (CORRECTED)
**Original proposal:** grant `email` + `mobile` to the anon role so
`ProfessionalPublic`'s contact card works for logged-out visitors.

**CORRECTED decision (supersedes the original):**
> **Do NOT grant `email` or `mobile` to the anon role, in ANY form — column
> grant, view, or RPC. Logged-out visitors must never see them. If
> `ProfessionalPublic` shows email/mobile, hide those fields for logged-out
> visitors and show them only to authenticated users.**

Additionally: **no anon-access SQL is written in this phase** — that belongs to
a later phase.

**Implementation applied:**
- `ProfessionalPublic.tsx` now branches its `users` select: `email, mobile` are
  only requested when `user` (authenticated) exists.
- The contact card renders real details only when `hasAcceptedReferral && user`;
  otherwise it renders the locked placeholder ("Accept a referral request to
  unlock contact details.") — which already existed in the code.
- `RecruiterPublic.tsx`'s `select('*, slug')` was narrowed to an explicit column
  list (`id, full_name, slug, email, banner_theme`) as prerequisite hygiene for
  any future anon grant.
- `database/28-fix-live-schema-drift.sql` contains **zero** anon GRANT/policy
  statements. Its verification query 8 asserts anon grants on `users` do **not**
  exist (expects 0 rows).

---

## Edits made

### Batch 1 — Navigation (6 broken links + 1 orphan route)

| File | Before | After |
|---|---|---|
| `src/pages/Applications.tsx:239` | `` navigate(`/job-seeker/job/${...job_id}`) `` | `` navigate(`/jobs/${...job_id}`) `` |
| `src/pages/StudentDashboard.tsx:74` | `` to={`/job-seeker/job/${job.job_id}`} `` | `` to={`/jobs/${job.job_id}`} `` |
| `src/pages/StudentDashboard.tsx:278` | `` to={`/job-seeker/job/${j.job_id}`} `` | `` to={`/jobs/${j.job_id}`} `` |
| `src/pages/StudentDashboard.tsx:384` | `` to={`/job-seeker/job/${j.job_id}`} `` | `` to={`/jobs/${j.job_id}`} `` |
| `src/pages/StudentDashboard.tsx:532` | `` to={`/job-seeker/job/${j.job_id}`} `` | `` to={`/jobs/${j.job_id}`} `` |
| `src/pages/ProfessionalDashboard.tsx:198` | `to="/professional/talent-search"` | `to="/professional/talent"` |
| `src/pages/ProfessionalDashboard.tsx:300` | `href: '/professional/talent-search'` | `href: '/professional/talent'` |
| `src/components/CommandPaletteInner.tsx:25` | student `href: '/job-seeker/referrals'` (no route) | unchanged — route now exists (see below) |
| `src/components/CommandPaletteInner.tsx:47` | `href: '/admin/dashboard'` (no route) | `href: '/admin/overview'` |
| `src/components/layout.tsx:109` | `` href: `${prefix}/applications` `` (no route) | `href: '/recruiter/jobs'` |
| `src/App.tsx` (lazy imports) | — | `+ const MyReferrals = lazyWithRetry(() => import('@/pages/MyReferrals'))` |
| `src/App.tsx` (routes) | — | `+ <Route path="/job-seeker/referrals" element={<RequireRole allowed={['student','admin']}><MyReferrals /></RequireRole>} />` |

All other nav hrefs in `layout.tsx` were verified against `App.tsx` routes
(`bookmarks`, `activity`, `analytics` for all three roles) — all valid.

### Batch 2 — jobs `stage` → `status` unification (v2 source of truth)

Live DB has the legacy `stage` enum with **lowercase** values
(`draft/active/paused/closed`). v2 schema and `AppContext.updateJob` already
write `status`. All DB reads/writes switched to `status`.

| File:line | Before | After |
|---|---|---|
| `src/lib/db.ts:754` | `.select('... applicants, referrals, stage, posted_at ...')` | `.select('... applicants, referrals, status, expires_at, posted_at ...')` |
| `src/lib/db.ts:800-805` | `row.stage === 'active' ? ... : row.stage === 'paused' ? 'Paused' : 'Draft'` | `row.status === 'active' ? ... : 'paused' ? 'Paused' : 'closed' ? 'Closed' : 'Draft'` + `expires_at: row.expires_at ?? undefined` |
| `src/pages/ReferralJobs.tsx:213` | `.select('... description, skills, posted_at, stage, ...')` | `.select('... description, posted_at, status, ...')` (dropped nonexistent `skills`) |
| `src/pages/ReferralJobs.tsx:214` | `.eq('stage', 'Active')` (invalid enum value → 400) | `.eq('status', 'active')` |
| `src/pages/ReferralJobs.tsx` (JobRow type) | `skills: string[] \| null` / `stage: string` | `skills?: string[] \| null` / `status: string` |
| `src/pages/RecruiterJobs.tsx:57` | `.update({ stage: 'closed' })` | `.update({ status: 'closed' })` |
| `src/pages/RecruiterJobs.tsx:696` | `stage: 'draft'` | `status: 'draft'` |
| `src/pages/RecruiterJobs.tsx:710` | `stage: (data.stage === 'active' ? ... ) as 'Active'\|'Paused'\|'Draft'` | `stage: (data.status === 'active' ... 'closed' ? 'Closed' : 'Draft') as ...\|'Closed'` |

`AppContext.updateJob` already writes `dbPatch.status` + `expires_at` — no
client change needed; it becomes correct once migration 28 runs.
Legacy `stage` column is **kept**, just no longer read/written.

### Batch 3 — Query correctness

| File:line | Before | After | Why |
|---|---|---|---|
| `src/lib/v2/applications.ts:115` | `company: j.company_name ?? j.company` | `company: j.department` | Neither `company_name` nor `company` exists on live `jobs` — page always showed "Unknown Company" |
| `src/lib/v2/applications.ts:147-155` | `.from('profiles_job_seeker').select('user_id, full_name, email').in('user_id', ...)` | `.from('users').select('id, full_name, email').in('id', ...)` | Names/emails live on `users` |
| `src/lib/v2/matching.ts:361` | `.eq('open_to_work', true)` | `.eq('is_open_to_work', true)` | Real column name |
| `src/lib/v2/matching.ts:458-462` | `.from('profiles_job_seeker')...eq('user_id', ...)` | `.from('users')...eq('id', ...)` | `full_name` lives on `users` |
| `src/pages/admin/Settings.tsx:106-112` | `.from('profiles_professional').select('user_id, full_name')` | `.from('users').select('id, full_name')` | `full_name` lives on `users` |
| `src/hooks/useVerification.ts:149` | `type: 'id_card'` | `request_type: 'id_card'` | Live column is `request_type` (CHECK: `email_otp\|id_card`) |
| `src/pages/Settings.tsx:137` | `type: 'id_card'` | `request_type: 'id_card'` | Same |
| `src/components/AnnouncementBanner.tsx:26,32-34` | `if (localStorage.dr_ann_unsupported === '1') return` + on error `localStorage.setItem('dr_ann_unsupported','1')` | flag logic removed; `if (error \|\| !data) return` | The flag permanently disabled the banner for returning users after the first 400 |
| `src/pages/RecruiterPublic.tsx:67` | `.select('*, slug')` | `.select('id, full_name, slug, email, banner_theme')` | Narrowed to consumed columns (prerequisite for any future anon grant) |

### Decision-3 correction — `src/pages/ProfessionalPublic.tsx`

| Location | Before | After |
|---|---|---|
| imports | — | `+ import { useAuth } from '@/context/AuthContext'` |
| component | — | `+ const { user, loading: authLoading } = useAuth()` |
| fetch guard | `if (!paramId) return` | `if (!paramId \|\| authLoading) return` |
| users select | always `select('full_name, email, mobile, city, ...')` | branches: authenticated → includes `email, mobile`; anonymous → **excludes** them |
| result typing | inferred | explicit cast shape (supabase type parser can't handle interpolated select strings) |
| effect deps | `[paramId]` | `[paramId, authLoading, user]` |
| contact card | `{hasAcceptedReferral ? (` | `{hasAcceptedReferral && user ? (` — logged-out visitors always get the locked placeholder |

---

## Migration file (run 3 SUCCEEDED — 28 + 28b applied; postcheck ran)

**Companion files (all new):**
- `database/28-preflight-checks.sql` (28a) — 15 read-only preflight checks
- `database/28b-jobs-stage-status-sync.sql` — DDL: idempotent sync trigger +
  function keeping `jobs.stage` ↔ `jobs.status` identical on every write
- `database/28d-jobs-status-transition.sql` — DDL: idempotent v2 transition
  trigger + function stamping `posted_at`/`closed_at` on status changes
  (added after C10's first run proved live never had it)
- `database/28-postcheck.sql` (28c) — C1–C9 read-only check groups + C10, which
  writes 7 test rows inside a transaction that always ends in `ROLLBACK`
- `database/28-rollback-notes.md` — 28 rollback = restore snapshot; 28b/28d
  rollback = four DROP statements

`database/28-fix-live-schema-drift.sql` — guarded, idempotent, non-destructive
(modeled on `database/27-fix-live-schema-drift.sql`), ends with
`NOTIFY pgrst, 'reload schema'`. Covers: `jobs` (+`status` backfilled from
`stage`, `track`, `requirements`, `expires_at`, `company_id`, `applicant_count`,
`referral_count`, `created_at`, `closed_at`), `applications`, `announcements`,
`screening_criteria`, `screening_attempts`, `professional_capacities`,
`notification_preferences`, `error_logs`, `profiles_job_seeker.bio`,
`matches`, new `profile_history` and `trust_score_adjustments` tables.

**Contains NO anon-access SQL** (per corrected Decision 3). Includes trailing
verification SELECTs; verification 8 asserts anon `users` grants do not exist.

**Run attempt 1 — FAILED, whole DO block rolled back, database untouched
(preflight P7 baseline still valid).** Error `23505 duplicate key value
violates unique constraint "notification_preferences_pkey"` / `DETAIL: Key
(user_id)=(…) already exists` at the first seed INSERT (file line 491 =
PL/pgSQL line 414). Root cause: live `notification_preferences` has its PK on
the legacy one-row-per-user `user_id`; section 7 added `id` but never moved
the PK to `id`, so the seed's second row per user tripped the PK — `ON CONFLICT
(user_id, type, channel)` covers only the new unique index.

**Fix (section 7 PK move) executed in run #2 — PROVEN:** sections 1–9 all
completed inside the transaction, including the PK drop/add, id regeneration
and the four seeds.

**Run attempt 2 — FAILED at section 10 (matches), rolled back; DB still
untouched, P7 baseline still valid.** Error `42701: column "source" of
relation "matches" already exists` on `ADD COLUMN source public.match_source
NOT NULL DEFAULT 'algorithm'`. Root cause, same bug class: live `matches`
already has `source` (the anon PostgREST drift probe mis-reported it as
missing — stale schema cache; preflight P5 did list `matches.source` and its
matrix would have shown "exists" — missed in review), while section 10
guarded all seven column ADDs behind only `match_score`'s absence.

**Fix applied (not yet executed):** every column in section 10 now has its
own `IF NOT EXISTS` guard — a pre-existing `source` skips with a NOTICE
instead of aborting. Sections 11–12 re-verified safe (table-existence
guards, `DROP POLICY IF EXISTS`, `CREATE INDEX IF NOT EXISTS`).

**Run 3 — SUCCESS.** `28-fix-live-schema-drift.sql` completed (PK moved to
`id`, seeds applied, `matches.source` skipped with NOTICE), then `28b` and
`28-postcheck.sql` ran to completion; **C10c surviving_test_rows = 0**.
**Postcheck C10 first run — 6 of 7 FAIL** (C10-6 passed only because both
column defaults are `'draft'` — a false green with zero triggers installed).
Root cause from the `pg_trigger`/`pg_proc` probe: **28b never executed on
live** (`sync_installed=false`, `sync_fn_exists=false`), and **live never had
the v2 transition trigger either** (`trg_jobs_status_transition` +
`jobs_status_transition()` both absent — a pre-existing gap, not a 28/28b
product; `posted_at default=now()` explained C10-4's lone anomaly).
**Fix:** run `28d-jobs-status-transition.sql` (installs the v2 transition
trigger verbatim from `v2-schema/schema.sql`) + re-run 28b (idempotent), then
re-run postcheck → expect C10 7×PASS, C10a-2 both true, C10c = 0.
**Fix APPLIED (2026-11-24):** ran 28b (re-run, idempotent) + new
`28d-jobs-status-transition.sql`. pg_trigger probe confirms
`sync_installed=true`, `transition_installed=true`, firing order
`trg_jobs_stage_status_sync [O] < trg_jobs_status_transition [O] <
trg_jobs_updated [O]` — all three enabled.
**Green so far:** C7 (0 policies / 41 pre-existing grants);
`28-verify-one-shot.sql` (drift_rows = 0, job_status = 4 v2 labels,
matches.source = `match_source`, notif_rows = 105); **C9 = HTTP 200 `[]`**
(PostgREST sees `jobs.status`; `[]` = anon sees 0 rows under RLS — correct);
C10c surviving_test_rows = 0 across three runs; **C5 captured** —
announcements 0, applications 0, error_logs 6, jobs 4, matches 0,
notification_preferences legacy 21, professional_capacities 7,
profiles_job_seeker 23, screening_attempts 0, screening_criteria 21,
users 27.
**P7 substitution:** the P7 baseline was never persisted to disk (no file
contains it). Source proof stands in: `28-fix-live-schema-drift.sql` has
ZERO `DELETE FROM` — its 15 UPDATEs are guarded column backfills — so no
count can have dropped below P7; the only rows 28 inserts are typed
notification_preferences seeds, excluded by C5's `type IS NULL` filter.
Any real delta vs P7 would be growth (live traffic), never loss.
**C10 verdict grid RECEIVED: 7/7 PASS (both screenshots, run 4).** The two
rows the old failure mode broke — C10-4 `posted_at=set` and C10-5
`closed_at=set` — confirm `trg_jobs_stage_status_sync` and
`trg_jobs_status_transition` both fire correctly on live. C10c = 0 test rows
survived. **Phase 28 verification is complete: all checks green.**

**C7 finding (post-run):** Verification 8 / C7 report
`anon_users_column_grants = 41`, `anon_users_policies = 0`. **Not a 28
regression** — repo-wide, the only anon GRANT/REVOKE SQL in project history
is function-EXECUTE in migrations 19/20; 28/28b contain none. 41 = one row
per column = Supabase's pre-existing default table-level `SELECT` grant.
Functional test `SET ROLE anon; SELECT count(*) FROM public.users` fails
with **`42501 permission denied for function is_admin`** — anon's path
through the `users` SELECT qual calls `is_admin()`, whose EXECUTE anon
lacks → **anon sees 0 rows, zero exposure, Decision 3 holds in effect; the
grants are latent only.** P13/C7's "expect 0 grants" criterion corrected in
both files (Supabase default privileges make 0 unattainable without an
explicit REVOKE). Remediation shipped as **phase 29** (see Open item 2):
REVOKE blanket → 12-column GRANT (no email/mobile) → replace
`users_select_merged` with a zero-function `USING (true)` policy. The
preflight diagnostic proved the CASE gate cannot hide the call — EXECUTE is
checked when the query is PLANNED, so `is_admin()` had to leave anon's plan
entirely, not merely sit behind a branch.

---

## Gates (real output)

### `npm run build` — exit code 0
```
> directrefer@0.0.0 build
> tsc -b && vite build

vite v7.3.6 building client environment for production...
transforming...
✓ 3354 modules transformed.
rendering chunks...
computing gzip size...
...
dist/assets/MyReferrals-CsSFWCIO.js                    8.74 kB │ gzip:  3.21 kB
dist/assets/ProfessionalPublic-CRxG9rIn.js            17.00 kB │ gzip:  5.02 kB
dist/assets/index-Btq6O867.js                        355.91 kB │ gzip: 108.12 kB
✓ built in 17.02s

=== npm run build exit code: 0 ===
```
(Only pre-existing Vite warnings about mixed dynamic/static imports of
`supabase.ts` and `db.ts` — present before this work, not introduced here.)

### `npx eslint src --quiet` — exit code 0
```
--- npx eslint src --quiet ---
=== eslint exit code: 0 ===
```
(no output = no errors)

### `git diff --stat`
```
 src/App.tsx                            |  2 ++
 src/components/AnnouncementBanner.tsx  |  7 +-----
 src/components/CommandPaletteInner.tsx |  2 +-
 src/components/layout.tsx              |  2 +-
 src/hooks/useVerification.ts           |  2 +-
 src/lib/db.ts                          | 11 ++++++----
 src/lib/v2/applications.ts             | 12 +++++------
 src/lib/v2/matching.ts                 |  6 +++---
 src/pages/Applications.tsx             |  2 +-
 src/pages/ProfessionalDashboard.tsx    |  4 ++--
 src/pages/ProfessionalPublic.tsx       | 39 +++++++++++++++++++++++++++-------
 src/pages/RecruiterJobs.tsx            |  6 +++---
 src/pages/RecruiterPublic.tsx          |  2 +-
 src/pages/ReferralJobs.tsx             |  8 +++----
 src/pages/Settings.tsx                 |  2 +-
 src/pages/StudentDashboard.tsx         |  8 +++----
 src/pages/admin/Settings.tsx           |  8 +++----
 17 files changed, 73 insertions(+), 50 deletions(-)

?? database/28-fix-live-schema-drift.sql   (new, untracked)
```

---

## Review pass (2026-09-22, second session — no features, no SQL run, no commits)

### R1. RecruiterPublic.tsx — `email` removed from select
Evidence: `email` appeared exactly twice in the file — the `RecruiterData.user`
interface type (line 20) and the select (line 68). Grepping the file for
`email|mobile|phone` returned only those two lines: **the component never
renders email, mobile, or phone.** The only contact affordance is the
"Contact Recruiter" button, which calls `startConversation` (lines 148-153) —
a conversation, not a contact-detail reveal.

Therefore no `useAuth` gating was needed (unlike ProfessionalPublic, which does
render a contact card). Changes applied:
- `select('id, full_name, slug, email, banner_theme')` →
  `select('id, full_name, slug, banner_theme')`
- removed `email: string` from the `RecruiterData.user` interface so the
  `userData as RecruiterData['user']` cast still type-checks

### R2. AnnouncementBanner.tsx — one-time flag cleanup + visible errors
- Added a try/catch `localStorage.removeItem('dr_ann_unsupported')` at the top
  of the load effect: one-time cleanup so users who hit the old permanent
  short-circuit get banners again.
- Replaced the silent `if (error || !data) return` with
  `if (error) { console.error('Failed to load announcements:', error); return }`
  followed by a separate `if (!data) return`.

### R3. Migration 28 review answers
**(a) jobs.status backfill mapping.** Lines 112-114:
```sql
ALTER TABLE public.jobs ADD COLUMN status public.job_status NOT NULL DEFAULT 'draft';
UPDATE public.jobs
   SET status = COALESCE(stage::text, 'draft')::public.job_status;
```
It is a **direct text cast, not a CASE mapping** — `stage::text` is reinterpreted
as `job_status`, with NULL → `'draft'`. This works because the labels are
identical. Verification of the labels (two independent sources):
- `v2-schema/schema.sql:25` — `CREATE TYPE job_status AS ENUM ('draft', 'active', 'paused', 'closed');`
- **live re-probe this session** (read-only HTTP GET against `/rest/v1/jobs`):
  - `stage=eq.active` → HTTP 200 `[]`
  - `stage=eq.draft` → HTTP 200 `[]`
  - `stage=eq.paused` → HTTP 200 `[]`
  - `stage=eq.closed` → HTTP 200 `[]`
  - `stage=eq.Active` → **HTTP 400** `invalid input value for enum job_stage: "Active"`
  → live enum type is `job_stage`, labels are lowercase, and `Active` is
  rejected. The cast is safe for all four values; a fifth unexpected label
  would abort the transaction (guarded against by preflight check P3).

**(b) unique indexes created — exactly three:**
1. `uq_professional_capacities_user_period` on `(user_id, period_start)` — line 458
2. `uq_notification_preferences_user_type_channel` on `(user_id, type, channel)` — line 487
3. `uq_matches_job_candidate` on `(job_id, candidate_id)` — line 580

All three are `CREATE UNIQUE INDEX IF NOT EXISTS` **and** each sits behind a
duplicate-count guard (`IF v_cnt = 0 ... ELSE RAISE NOTICE ... SKIPPED`), so a
duplicate-laden table skips the index instead of erroring. Two further
non-unique indexes exist (`idx_profile_history_user`,
`idx_trust_score_adjustments_user`, both `IF NOT EXISTS`).

**(c) idempotency / NOTIFY / GRANT-anon:**
- **Idempotent: YES.** Every `CREATE TYPE` is guarded by a `pg_type` lookup;
  every `ALTER TABLE ADD COLUMN` by an `information_schema.columns` lookup;
  `CREATE TABLE` by `information_schema.tables`; `CREATE POLICY` is preceded by
  `DROP POLICY IF EXISTS`; all indexes are `IF NOT EXISTS` plus duplicate
  guards; the notification seed uses `ON CONFLICT DO NOTHING`. Backfills run
  only inside the "column was just added" branch, so a second run is a no-op.
  Verified by scanning all 100 mutating statements against the 92 guard
  boundaries — no unguarded DDL/DML.
- **Ends with NOTIFY: YES.** Line 683, `NOTIFY pgrst, 'reload schema';` is the
  last statement of the DO block (before `END $mig28$;` line 685).
- **NO GRANT / anon policy: YES for anon** — zero `TO anon` statements; the
  only GRANTs are lines 628 and 669, both `TO authenticated` on the two newly
  created tables (`profile_history`, `trust_score_adjustments`). Comment block
  lines 40-42 and 677-678 record the deferral; verification query 8
  (lines 757-766) asserts anon `users` policies and column grants return zero
  rows.

### R4. Companion files created (read-only / additive)
- `database/28-preflight-checks.sql` — 15 read-only checks: enum types, enum
  labels, stage→status mapping verdict (P3 critical gate), `jobs.stage`
  existence (P4), full column-existence matrix (P5), backfill source columns
  (P6), row-count baseline (P7), one duplicate check per unique index (P8a-c),
  FK orphan check (P9), preference-boolean source counts (P10), new-table
  absence (P11), `criteria_id` nullability (P12), anon `users` = 0 (P13), the
  live `users` SELECT policies for question 5 evidence (P14), and
  `notification_preferences` constraints/indexes recording the pre-28 PK on
  `user_id` (P15).
- `database/28-postcheck.sql` (28c) — C1–C9 read-only check groups: column
  existence (C1), 11 backfill-consistency mismatch counts that must all be 0
  (C2), the 3 unique indexes + duplicate re-check (C3/C3b) +
  `notification_preferences` PK columns = `id` (C3c), new tables RLS +
  policy counts (C4), row counts vs preflight baseline (C5 — notification_preferences
  counts legacy `type IS NULL` rows only, since the seeds add typed rows by
  design), `criteria_id`
  nullable (C6), anon `users` still 0/0 (C7), enum integrity (C8), API probe
  note (C9) — plus **C10**, which proves 28b's sync trigger in both directions
  on INSERT and UPDATE (7 verdict rows, all must read PASS), confirms
  `posted_at`/`closed_at` still get stamped, and ends in `ROLLBACK` so 0 test
  rows survive (C10c). C10a inventories the `jobs` triggers in firing order.
- `database/28-rollback-notes.md` — scope table (additive changes + the
  `notification_preferences` PK swap), why rollback =
  restore snapshot, required order snapshot → preflight → migrate → postcheck,
  snapshot procedure, rollback steps, what is safe to re-run, what 28
  deliberately does not do, and 5 residual risks.

### R5. `v2/applications.ts` users query under RLS — recruiter view
`getJobApplications` (applications.ts:147-150) runs
`.from('users').select('id, full_name, email').in('id', candidateIds)` as an
authenticated recruiter (callers: `RecruiterJobs.tsx:273-274, 537-538`).

Evidence in repo — both candidate live policies are permissive for any
authenticated user, with no ownership or role condition:
- `v2-schema/rls-policies.sql:88-90` —
  `CREATE POLICY "users_select_authenticated" ON users FOR SELECT TO authenticated USING (deleted_at IS NULL);`
- `database/05-fix-toggle-rls-and-rpcs.sql:101-103` and `fix-profile-rls.sql:122-124` —
  `CREATE POLICY "Users visible to authenticated users" ON users FOR SELECT USING (auth.role() = 'authenticated');`

Both grant SELECT on **all** user rows to every authenticated session, so a
recruiter can read candidate `id, full_name, email`. Column existence is
supported by `AuthContext.tsx:37-45`, which upserts `email` and `full_name`
into `users` on every login — a path that works in production.

**VERDICT: works, per code/schema evidence — but the live policy variant is
UNVERIFIED.** Only the `anon` role was probed against `users` (401); no
authenticated session was available to confirm which of the two policy variants
is actually installed. One behavioural caveat: if the live policy is the
`deleted_at IS NULL` variant, soft-deleted candidates are silently omitted from
`byUser`, so their name/email render blank rather than erroring. Preflight
check **P14** records the live policies so this resolves to verified at
preflight time.

### R6. ReferralJobs `.eq('status', 'active')` vs v2 enum labels
`ReferralJobs.tsx:214` filters `.eq('status', 'active')`.
`v2-schema/schema.sql:25`:
```sql
CREATE TYPE job_status AS ENUM ('draft', 'active', 'paused', 'closed');
```
and `v2-schema/schema.sql:473`:
```sql
status          job_status NOT NULL DEFAULT 'draft',
```
**MATCH** — `'active'` is a member label, lowercase, exactly as written.

### R7. Required execution order
```
1. SNAPSHOT / BACKUP                      ← the only rollback path
2. database/28-preflight-checks.sql        (read-only; record P7 row counts)
3. database/28-fix-live-schema-drift.sql   (STAGING first, then production)
4. database/28b-jobs-stage-status-sync.sql (DDL: stage <-> status sync trigger)
5. database/28-postcheck.sql               (28c; C1-C9 read-only, C10 writes
                                            inside a transaction that always
                                            ends in ROLLBACK; C5 must equal P7)
```
Staging must pass 3–5 before production runs 3. No step has been executed in
this session — all four companion files are new and untracked.

### Review-pass gates (real output)
```
=== npm run build exit code: 0 ===   (tsc -b && vite build, ✓ built)
=== eslint exit code: 0 ===          (no output = no errors)
```

## Open items / next phases

1. **Phase 28 — DONE, all checks green.** The 5-step SQL order ran to
   completion (attempt 1's `notification_preferences` PK failure was fixed
   in-file and re-run; P7 baseline stayed valid), 28b + 28d installed, the 3
   `jobs` triggers enabled in firing order, C10c = 0, C9 = HTTP 200 `[]`, C5
   all 11 rows captured, **C10 verdict 7/7 PASS**, build/eslint/secret-scan
   green, pushed and deploy-verified (live bundle `index-BWc8bqKj.js`).
2. **Anon access phase — DONE (phase 29, `29-anon-users-fix.sql`).** Order:
   `REVOKE SELECT ON public.users FROM anon` (41 column rows → 0; PostgreSQL
   revokes table-level and column-level together) → `GRANT SELECT (12 public
   columns)` = `id, full_name, slug, avatar_url, city, state, country,
   linkedin, banner_theme, verified, professional_verified,
   work_email_verified` — the exact union of every logged-out call site;
   **`email`/`mobile`/`work_email` never granted, in any form** → CREATE
   `users_select_public USING (true)` **before** dropping
   `users_select_merged` (authenticated never went a statement without a
   SELECT policy; qual has zero function calls so anon's plan cannot mention
   `is_admin()`; authenticated's effective visibility is unchanged — its old
   right disjunct `auth.role() = 'authenticated'` was always true) →
   `NOTIFY pgrst, 'reload schema'`. Every statement-boundary state is
   fail-closed, so no transaction was needed (pooled-connection safe), and
   the file is idempotent. Verification grid 6/6 as expected (anon = 12
   columns, only `users_select_public`, qual `true`). **Anon probes: the
   exact request that returned 401 now returns 200 with allowlisted columns
   only; `select=email` / `mobile` / `work_email` / `*` all fail 401/42501.**
   Logged-out `users` selects were already narrowed, but the pages still
   rendered skeletons — see open item 3. Known-fail-closed remainder:
   insert/update/delete merged quals still mention `is_admin()`; anon has no
   logged-out write path to `users` and any attempt 42501s exactly as before
   (pre-existing, untouched, informational only).
3. **`AppContext` data gate never cleared for logged-out visitors (fixed).**
   `loading` is `useState(true)` and its only `setLoading(false)` lived inside
   the authenticated branch of the data effect, whose `!user` arm returned
   early — so for a logged-out visitor `usePageLoading` returned `true`
   forever and any page gated on it showed a skeleton indefinitely. This hid
   the phase-29 401s behind a spinner rather than surfacing them. Pre-existing
   committed code (last touched `519f782`), not a 28/29 regression. Fix: an
   effect keyed on `[user?.id, authLoading]` that sets `loading` when a session
   appears and clears it once auth resolves with none. Verified locally: the
   three public profile pages render logged-out with a clean console.
4. **`profiles_recruiter` / `profiles_job_seeker` are still anon-blind
   (open, needs a decision).** Both tables' SELECT policies are
   `TO authenticated` only, so anon reads them as 0 rows — `RecruiterPublic`
   and `JobSeekerPublic` resolve the user fine now, then `.single()` on the
   profile row returns PGRST116/406 and the page renders NotFound.
   `profiles_professional` works only because `fix-extension-rls.sql` added an
   anon SELECT policy for the Chrome extension. Granting anon access here is
   NOT a mechanical repeat of phase 29: both pages use `select('*')`, and
   `profiles_job_seeker` carries `resume_url`, `resume_text`,
   `screening_status`, `screening_score`, `notice_period`, `why_me`, while
   `profiles_recruiter` carries `work_email`. Column grants would break
   `select('*')`, so this needs a narrowed frontend select plus an explicit
   column allowlist — deferred as phase 30 pending approval.
5. **Commit/push/deploy:** requires explicit user approval. Nothing has been
   committed; working tree holds all changes above.

## Deferred (identified, deliberately NOT fixed this phase)

1. **Capacity `.single()` fail-open (PGRST116).** Both capacity reads use
   `.single()` and ignore `error`, so a missing `professional_capacities` row
   silently disables the limit instead of being handled:
   - `src/components/CapacityMeter.tsx:211-217` — no row ⇒ `data` is null and
     the component keeps its local default, reporting a capacity that was
     never read from the DB.
   - `src/lib/v2/matching.ts:322-326` — no row ⇒ `capacity` is null and the
     `used >= max_capacity` guard at `matching.ts:328` is skipped, so matching
     proceeds regardless of capacity (fail-open).
   Fix shape (later phase): `.maybeSingle()` + an explicit no-row policy.
2. **Legacy `api/` layer writes only `stage`.** `api/jobs.js:30` (insert),
   `api/jobs.js:51` (update) and `api/admin.js:76` (admin status update) write
   `stage` and never `status`. The layer is frozen this phase; 28b's
   `trg_jobs_stage_status_sync` is what keeps `status` correct for these
   writes. If the layer is ever retired, the trigger can be retired with it —
   DROP lines in `database/28-rollback-notes.md`.

## Known remaining console errors (root-caused, pending migration 28)

- `JobDetail` selects `requirements, track, status, expires_at` → fixed by mig 28
- Application submit writes `resume_url, notes` → fixed by mig 28
- Recruiter pause/close writes `status, expires_at` → fixed by mig 28
- Matching `match_score` order/upsert columns → fixed by mig 28
- Capacity meter `user_id, period_start, period_end, max_capacity, used` → mig 28
- Notification prefs `type, channel, enabled` → mig 28
- Error logging `page, stack, metadata` → mig 28
- `trust_score_adjustments`, `profile_history` 404 → created by mig 28
- Public profile pages 401 for logged-out visitors → deferred to anon phase

## Viewing-as (UI-only) � 2026-12-07 (uncommitted; no SQL, no commit, no push)

Bug: admin clicking "Job Seeker" (or Professional/Recruiter) only ever saw the admin
panel � `RequireRole` passed admins unconditionally and every redirect keyed off the
DB `role`.

Fix shape (client-only, mirrors `src/lib/impersonation.ts`):
- `src/context/AppContext.tsx` � `viewingAs: Role` state + `setViewingAs`, persisted in
  localStorage under `dr_viewing_as` (key removed when `'admin'`), defaults `'admin'`,
  reset on logout. **Zero DB writes; `users.role` untouched** (legit writers remain
  `updateUserRole` in `Users.tsx` and `request_role_change` RPC in Settings).
- `src/App.tsx` � `useEffectiveRole()` (`role === 'admin' ? viewingAs : role`) now drives
  `RequireRole`, `DashboardRedirect`, `MessagesRedirect`, `PublicRoute`.
- `src/components/ViewingAsBar.tsx` � persistent fixed bar (`z-[60]`, ImpersonationBanner
  pattern): "Viewing as: {label}" + "Switch back to Admin"; rendered only when
  `role === 'admin' && viewingAs !== 'admin'`; mounted next to `<ImpersonationWrapper />`.
- `src/components/UserMenuItems.tsx` � admin-only "View as {Job Seeker|Referrer|Recruiter}"
  items (filtered to exclude current view) + "Admin panel" now resets viewingAs first.
  Non-admins get no viewing-as entries.
- `src/components/layout.tsx` � sidebar "Admin" link hidden while viewing as another role.
- Effective-role fallbacks also applied in `CommandPaletteInner`, `NotFound`, `Forbidden`,
  `Login.tsx` post-login navigate.
- `AdminShell` Access Denied still keys off real `role` (correct: non-admins never render it).
- DB/RLS unchanged; anon email/mobile stays hidden.

### Tests � Playwright 3 scenarios, **9/9 PASS** (2026-12-07, dev :3000)

- S1a admin lands `/admin/overview` � S1b viewingAs=student ? `/job-seeker/dashboard` + bar
  � S1c `/admin/overview` bounces to viewed-as panel � S1d cleared ? admin panel again
- S2 zero non-GET `users` requests containing a `role` field during view-as switches
  (pre-existing `ensureUserRow` last_login_at PATCHes only � no `role` key)
- S3 non-admin: lands own panel, `/admin` + `/recruiter` redirect, no bar, no
  `dr_viewing_as` state
- Note: admin scenarios mock only the client-side role-read REST response (owner admin
  password unknown � CHECKLIST R4); DB never written.
- Gates: `npm run build` exit 0 � `npx eslint src --quiet` exit 0

**STOPPED for review � uncommitted by design.**


## Step 2: Role-landing fix (users.role single source of truth) - 2026-12-07 (uncommitted; no SQL, no commit, no push)

Bug: user picking Professional/Recruiter at login still landed on the Job Seeker
dashboard. Root causes confirmed by Playwright repro before the fix:
- Sign-in ignores the role picker entirely (picker only feeds signup metadata).
- `loadRealData` resolved role only `if (!roleLoaded)`, so a same-session account
  switch kept the previous account's role (repro: student -> professional = job-seeker).
- Missing row / unknown role silently fell back to `job_seeker` / `meta.role` /
  `'/job-seeker'` in 5 places (AppContext, Login, AuthCallback, VerifyEmail, dashboards).

Fix (client-only; `users.role` is the only authority):
- `src/context/AppContext.tsx` - role read = `users.role` only (kept the existing
  `job_seeker -> student` mapping); no `meta.role` fallback, no default. Missing row or
  unrecognised value -> new `roleUnknown` flag (never job-seeker); `setRoleLoaded(true)`
  either way; resolution no longer gated on `roleLoaded` so every sign-in re-resolves.
  Unknown role also clears `dr_active_role` + workspace cookie; persist effect gated on
  `!roleUnknown`. `roleUnknown` exposed in AppState/value/deps.
- `src/App.tsx` - new `RoleUnavailable` panel (message + Sign out); `PublicRoute` now
  waits for `roleLoaded` before any redirect (was redirecting on stale/default role) and
  shows the panel on unknown role; `RequireRole`, `DashboardRedirect`, `MessagesRedirect`
  likewise - unknown never reaches `/job-seeker`.
- `src/pages/Login.tsx` - post-login navigate waits for `roleLoaded`, uses the loaded
  role, `|| '/job-seeker'` fallback removed (unknown -> stays, panel takes over); sign-in
  clears stale `dr_active_role` + cookie before authenticating (logout already cleared).
- `src/pages/AuthCallback.tsx` - `getRoleRoute` returns null instead of `/job-seeker`;
  both navigation paths show an error state when role is unknown.
- `src/pages/VerifyEmail.tsx` - no `ROLE_ROUTE.student` default; unknown/no-session ->
  `/login`; `.single()` -> `.maybeSingle()` on the role read.
- Null-sweep for `getRoleFromPath(): Role | null`: `layout.tsx` (sidebar/breadcrumbs/
  topbar), `UserMenuItems`, `Messages`, `Network`, `MobileHeader`, `MobileBottomNav`,
  all three dashboards now fall back to the context role (never a hardcoded student).
- `OnboardingOverlay` now reads role from `useApp().role` (users.role) instead of
  `user_metadata.role` via `toRouteRole`.
- Admin untouched: three panels kept, viewing-as stays UI-only (S2 still: zero role writes).

### Tests - Playwright 4 roles x 3 scenarios + 2 regression, **14/14 PASS** (2026-12-07, dev :3000)

- Job Seeker / Professional / Recruiter: login -> own dashboard; refresh -> stays;
  typing another role's URL -> bounced back to own dashboard (9/9)
- Admin (role-read response mocked client-side only): login -> /admin/overview; refresh
  stays; typing /job-seeker/dashboard keeps the panel (view-as, by design) (3/3)
- Stale `dr_active_role=student` cache + professional login -> professional (1/1)
- student -> logout (UI) -> professional login -> professional (1/1; FAILED pre-fix)
- Regression: existing viewing-as suite **9/9 PASS** (incl. zero `users.role` writes)
- Gates: `npm run build` exit 0; `npx eslint src --quiet` exit 0

**STOPPED for review - uncommitted by design (no SQL, no commit, no push).**


---

## Fix 3 - Sign-in bounce: admin stale view-as trap + inert role picker (2026-12-07)

### Report
"i do sign in as professional but its keep going back to jobseeker profile again and
again ... for all the 3 profile" - after Fix 2 (`d92eb4e`) was already live on production.

### Root cause (reproduced on dev before fixing)
Two defects combined into one trap:

1. **Stale `dr_viewing_as` survives sign-in.** The account is `role=admin`; a leftover
   `dr_viewing_as='student'` (from earlier view-as testing) made `useEffectiveRole()`
   resolve to `student` on every auth redirect - `PublicRoute`, `DashboardRedirect`,
   `RequireRole` then sent the user to `/job-seeker/...` on **every** sign-in and also
   bounced them back from `/professional/...` and `/recruiter/...` (RequireRole line:
   `allowed.includes(effectiveRole)` fails -> `Navigate` to `ROLE_ROUTE[student]`).
   Repro: `admin + stale dr_viewing_as=student` -> landed `/job-seeker/dashboard` 100%
   of runs, **even when the Professional card was clicked**.
2. **The sign-in role picker was inert for admins.** Login's navigate effect used
   `role === 'admin' ? viewingAs : role` - the clicked card (`selected`) was ignored for
   admins, so all three cards produced the same landing. Non-admins picking another
   role's card got a silent bounce instead of an explanation.

### Fix
- `src/pages/Login.tsx` - navigate effect rewritten:
  - admin: lands on the **clicked card's** workspace (`pickerTouched && selected`),
    default (no card) -> `/admin/overview` **and** `setViewingAs('admin')` which wipes
    the stale key (`persistViewingAs('admin')` removes it);
  - non-admin + wrong card: explicit inline error ("This is a Job Seeker account - it
    can't open the Referrer workspace..."), stays on `/login`, **no sign-out** (a
    `signOut()` here remounted Login and lost the error - found by repro);
  - non-admin + own card / no card: unchanged -> own `ROLE_ROUTE[role]`;
  - `loading` guard + `submitCount` so the effect re-runs exactly once per submit and
    never navigates mid-submit.
- `src/App.tsx` - `PublicRoute`: `/login` renders its children even when authenticated
  (Login owns its own redirect; PublicRoute's blanket redirect was beating the picker).
- `src/components/GoogleSignInButton.tsx` (both GSI + popup paths) and
  `src/pages/AuthCallback.tsx` - `setViewingAs('admin')` after OAuth sign-in so a stale
  view-as can never decide the landing of an OAuth session either.
- `src/pages/VerifyEmail.tsx` - `setViewingAs('admin')` before the post-verify redirect.
- `src/components/OnboardingOverlay.tsx` - hides while `pathname === '/login'` (repro
  showed the overlay covering the login page and its error after sign-in).

Viewing-as semantics unchanged: still UI-only, never writes `users.role` (S2 clean).

### Tests - Playwright, **31/31 PASS** (2026-12-07, dev :3000)
- New picker suite **8/8**: stale student view-as + Professional/Recruiter/Job-Seeker
  card -> correct landing; no card -> `/admin/overview` + `dr_viewing_as` wiped;
  non-admin wrong card -> explicit error at `/login`; student/professional/recruiter
  normal landings unchanged.
- Fix 2 regression suite **14/14** (4 roles x login/refresh/foreign-URL + stale-cache +
  logout-switch).
- Viewing-as suite **9/9** (incl. zero `users.role` writes).
- Gates: `npm run build` exit 0; `npx eslint src --quiet` exit 0.

---

## Phase 10 - Final audit deliverables (2026-12-09; docs + one new script only; no src changes; no SQL run; no commit)

1. **scripts/smoke-probe.js (new)** - dep-free Node ESM probe matching scripts/load-test.js tooling.
   Env-only config (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY with .env fallback; optional AUTH_TOKEN for read probes; keys never printed/hardcoded).
   Probes every client surface: 43 REST tables (select=*), 331 client-used columns (select/filter/insert/update keys extracted from src), 18 RPCs (exact client param names, ALWAYS ANON so write-capable functions never execute against a live session), 3 storage buckets (sentinel GET distinguishes NoSuchKey vs NoSuchBucket), 1 edge function.
   PASS/FAIL + HTTP status per endpoint; exit 1 on any FAIL.
   **Run: 
ode scripts/smoke-probe.js -> 396 probes, 388 PASS / 8 FAIL.** Post-run counts unchanged (probe wrote zero rows).

2. **CHECKLIST.md re-verified -> final ID | status | evidence table delivered in the phase reply.**
   N1-N5 re-grepped this session (0 hits each); S1-S10 re-proven by the probe's column grid; all other items re-affirmed from recorded evidence.
   Result: **46 VERIFIED, R3 BLOCKED (needs owner-admin browser session), T1 -> VERIFIED this phase** (TEST-DATA S6 filled, S7 SQL delivered, not run).

3. **TEST-DATA.md updated:** S1 corrected (items 1/3/4 already 0 rows; source column does not exist -> it is ctivity_type; suspicious_activity = 315 unresolved all audit-era), S6 filled from live service-role counts, S7 = exact verify+DELETE SQL for job 738b696a, application a3b4eefd (+ state_history b923b9dc), referral dc301e81, conversation baa05b71 + 5 QA messages (mandate said 4 - live has 5, extra 'C3 dedupe test' 2026-11-30); account e2e-audit-20261127@directrefer.test matches NOTHING (0 auth / 0 public - already-deleted C4 throwaway). **SQL NOT RUN - owner executes.**

4. **Manual click-path checklist** for the 10 critical flows delivered in the phase reply.

5. **New risks surfaced by the probe (owner asked; NONE fixed yet):**
   - eview_verification_request -> HTTP 300 PGRST203 with the client's exact 2-param call (src/pages/admin/Approvals.tsx:83-86): two overloads (uuid,boolean) + (uuid,boolean,text) -> admin approve/reject on Verifications is broken (resolution fails BEFORE permission, role-independent).
   - storage bucket ideo-interviews DOES NOT EXIST (NoSuchBucket, anon and service role): src/components/VideoUpload.tsx:87/96 uploads there -> screening video upload broken.
   - /api/send-email 404 in production: api/send-email.js absent from repo and git history; src/lib/email.ts:28 returns false -> verification/referral/reminder emails silently never send (AGENT_CONTEXT.md:37 stale).
   - edge function send-reference-request not deployed (404): client swallows it (ReferenceForm.tsx:167-169); mitigating: ReferenceForm itself has no importers (dead code).
   - dead-code schema drift (42703 if ever wired): company_members.joined_at (src/lib/team.ts:104-115), screening_references.user_id/sent_at (ReferenceForm upserts), users.phone_verified (src/pages/PhoneVerification.tsx:100), users.linkedin_url (src/lib/v2/api.ts:204 calculateProfileCompleteness - exported, never called).
   - pre-existing, intentionally unchanged: legacy api/ Vercel layer (unused by client; any active JWT; GETs un-role-gated; jobs.js:30/51 + admin.js:76 write stage synced by 28b; admin.js router IS admin-gated at 96-99) and capacity no-row fail-open (src/components/CapacityMeter.tsx:211-217, src/lib/v2/matching.ts:322-326 + guard :328) - both already recorded under Deferred above.

6. **Gates (this phase, docs+script only):** 
pm run build exit 0; 
px eslint src --quiet exit 0. Probe exit 1 is by design (8 real FAILs reported).

**STOPPED - nothing committed, no SQL run, no data touched (reads only).**
**UPDATE 2026-12-09 01:56:** owner ran TEST-DATA S7 in the Supabase SQL Editor -> section-6 POST-VERIFY emaining = 0 (T1 targets all deleted; account needed no action). Optional suspicious_activity (315) delete not confirmed - owner's call.

---

## Phase 11 - Full responsive pass, mobile + desktop (2026-12-09; no SQL, no commit, no push)

STEP 1 (read-only audit): viewport meta present (index.html:5); shared shell = layout.tsx (mobile main :529, desktop main :544) + MobileBottomNav (md:hidden, safe-area) + sidebar (hidden md:flex); 100vh at skeleton.tsx:196 / ResumePreview.tsx:184 / ReviewerScoring.tsx:250; fixed px widths in ScreeningQueue/IncentiveAdmin/ReviewerScoring/PhoneVerification; no device-gated routes - but 9 pages JS-branch on useMobile() (=768, aligns with md).

STEP 2 changes:
1. layout.tsx - mobile main gains mx-auto w-full min-w-0; desktop main max-w-7xl -> max-w-6xl; topbar search input gains min-w-0 (was overflowing 19px at 768); SidebarMenuButton x3 now gets isActive={active} so data-active=true reflects the route (a11y).
2. Grids -> grid-cols-1 md:grid-cols-2 lg:grid-cols-3 (referral/stats grids keep xl:grid-cols-4): FindProfessionals:760, Network:333, MyReferrals:152, ReferralInbox:460, StudentDashboard:240/320/457, RecruiterJobs:178 (BrowseJobsView).
3. ui/data-table.tsx - table hidden md:block + new md:hidden card list (label/value rows) = tables become cards on mobile, tables from md.
4. ui/dialog.tsx + ui/alert-dialog.tsx - bottom sheet on mobile (inset-x-0 bottom-0 rounded-t-2xl max-h-[85dvh] overflow-y-auto), centered from sm.
5. tailwind.config.js - hover + group-hover variants redefined under @media (hover: hover) -> hover styles only on hover-capable devices (verified in built CSS: 0 bare .hover\: rules).
6. 100vh -> 100dvh: skeleton.tsx:196, ResumePreview.tsx:184, ReviewerScoring.tsx:250. imgs gain max-w-full h-auto (VerificationModal:236, Settings:325). Card root gains min-w-0 (grid/flex children).
7. Raw tables without scroll wrappers fixed: CompanyTeam:164 + admin/Referrals:115 -> overflow-x-auto.
8. z-index verified already on one scale: content 0/10, sticky 20, floating 30, bottom nav 40, modals 50+ (50/60/100). No changes needed.
9. Profile headers verified, no change needed: StudentProfile/ProfessionalProfile JS-split at 768 = md (stacked <768, row >=768); desktop uses approved ProfileHeader (flex-col sm:flex-row).

VERIFY - new Playwright suite e2e/tests/responsive.spec.ts, 21/21 PASS: 360, 390, 430, 768, 1024, 1280, 1920 x (landing overflow, student dashboard nav/active/container, browse-jobs overflow). Checks: scrollWidth<=innerWidth, zero elements beyond viewport, zero clipped buttons, bottom nav visible <768 / sidebar >=768, aria-current/data-active matches route, main pb>=64px on mobile, main <=1152px and not edge-to-edge at >=1280. Two real bugs found+fixed en route: topbar overflow at exactly 768 (min-w-0) and 3-col dashboard grid squeezing card headers past the viewport (md:grid-cols-2 lg:grid-cols-3).

Gates: npm run build exit 0; npx eslint src --quiet exit 0; playwright 21/21. NOT committed, NOT pushed (per instruction).

---

## Phase 12 - Viewing-as bar removed, control moved into avatar menu (2026-12-09; no SQL, no commit, no push)

- Removed: src/components/ViewingAsBar.tsx (file deleted) + its only mount App.tsx:285 and import App.tsx:16. It was ixed top-0 z-[60] bg-primary and overlaid the sticky header; no padding/margin/sticky offsets compensated for it (grep: none), so removal leaves no gap.
- Added (view-as logic untouched - setViewingAs is UI state only, users.role never written): UserMenuItems.tsx useUserMenu gains isViewingOther = isAdmin && viewingAs !== 'admin' and a first menu item 'Switch back to Admin' (ShieldCheck icon, setViewingAs('admin') + navigate('/admin/overview') - same action as the old bar); UserMenuHeader shows 'Viewing as: <role>' line only in that state.
- Coverage: the menu is the desktop avatar dropdown (layout.tsx WorkspaceSwitcher :133-135) and the mobile sheet (MobileHeader :148-150) -> control reachable from every page at every size. Gating: isAdmin comes from users.role (AppContext:351) and is independent of viewingAs, so non-admins can never see or trigger it.
- VERIFY: new e2e/tests/viewing-as.spec.ts - 4/4 PASS at 360/390/430/1280 (student session): zero 'Switch back to Admin'/'Viewing as' text on 3 routes, header rect top <= 1px (no gap), scrollWidth <= innerWidth, avatar menu shows no view-as controls and still opens (Account Settings present). Admin-side path is CODE-PROVEN only (owner admin password unknown) - same limitation as R3.
- Gates: npm run build exit 0; npx eslint src --quiet exit 0; playwright 4/4. NOT committed, NOT pushed (per instruction).

---

## Phase 13 - Talent grid cards made uniform (2026-12-09; no SQL, no commit, no push)

- Issue (owner screenshot of /professional/talent): candidate cards had different heights per row - card height followed the skill-chip count, so a profile with 15 skills made its row tall while neighbours ended early and the Invite buttons did not line up.
- Fix (src/pages/TalentSearch.tsx, desktop grid only, no data/logic change): grid gains auto-rows-fr (every row = tallest row, so all cards are one constant size); grid item motion.div gains h-full; CardContent becomes flex min-h-0 flex-1 flex-col; Invite/message row mt-4 -> mt-auto pt-4 so actions pin to the card bottom; matchReasons capped max-h-20 and skills capped max-h-28, both overflow-y-auto so a long skill list scrolls inside the card instead of stretching every card.
- Mobile branch (TalentSearch.tsx:86 list view) untouched - single column, heights are per-item by design.
- VERIFY: new e2e/tests/talent-cards.spec.ts - PASS: at 1280px all grid cards within 2px of each other in height AND the Invite row within 2px of each card's bottom edge. Screenshot eyeballed: three cards flush top and bottom, buttons on one baseline.
- Gates: npm run build exit 0; npx eslint src --quiet exit 0. NOT committed, NOT pushed (per instruction).

---

## Phase 14 - Profile write-path wiring verified end-to-end, recruiter LinkedIn save fixed (2026-12-09; no SQL, no commit, no push)

- Verified wiring (UI edit -> profiles_* table -> render after cold reload) for all three profile routes with a new service-role read-back test.
- BUG FOUND + FIXED (src/pages/RecruiterProfile.tsx): both recruiter Save handlers sent company_linkedin, a column that does not exist on profiles_recruiter -> PostgREST PGRST204 -> the ENTIRE save 400'd, so recruiter profile edits silently never persisted (user saw 'Failed to save'). Fix per owner choice: LinkedIn URL now saved to users.linkedin (column exists, same as professionals) via a second update; company_linkedin removed from both payloads; profile load now reads users.linkedin alongside profiles_recruiter.
- VERIFY: new e2e/tests/profile-wiring.spec.ts - PASS 3/3: student headline -> profiles_job_seeker.headline, professional designation -> profiles_professional.job_title, recruiter company name -> profiles_recruiter.company_name + LinkedIn -> users.linkedin; each verified by service-role DB read AND by re-rendering after a full reload with drafts cleared (drafts otherwise mask the read-back). Original fixture values restored at the end of each test.
- Note: profiles_recruiter.company_linkedin exists only in dead code references (now zero) - schema drift already logged in Phase 12 open items (users.linkedin, users.phone_verified, etc.).
- Gates: npm run build exit 0; npx eslint src --quiet exit 0. NOT committed, NOT pushed (per instruction).

---

## Phase 15 - Full profile e2e suite: all three profile pages exercised end-to-end (2026-12-09; no SQL, no commit, no push)

- New e2e/tests/profile-e2e.spec.ts (9 tests): every editable section per role - student header (name/headline/location/LinkedIn/GitHub), career preferences, job preferences; professional header (8 fields), About/bio, skills add; recruiter header (company/industry/website/LinkedIn), About (description+highlights), benefits + office locations. Each test: UI edit -> service-role DB read of the target column -> cold reload (drafts cleared) -> value rendered back -> originals restored.
- Shared service-role REST helpers extracted to e2e/fixtures/db.ts; profile-wiring.spec.ts refactored to use them (same assertions, still PASS 3/3).
- VERIFY: profile-e2e 9/9 PASS + profile-wiring 3/3 PASS (12/12, ~4.6m). Gates: npm run build exit 0; npx eslint src --quiet exit 0.
- FINDING 1 (bug, needs SQL to fix): student Career Preferences - 'Career interests' and 'Expected salary' never persist. handleSaveCareer sends them (StudentProfile.tsx:154) but AppContext.updateStudent has no mapping for careerInterests/expectedSalary on write (AppContext.tsx:794-835) and none on load (AppContext.tsx:466-520) - values are in-memory only and reset to Not set on every reload. The test asserts today's behaviour with a KNOWN GAP message so a future fix flips it loudly. Fix needs a column (SQL) - owner decision.
- FINDING 2 (silent-failure risk, not fixed): profile saves are fire-and-forget - toast.success fires before the write resolves, and updateUserProfile/updateJobSeekerProfile swallow errors and return false (db.ts:1135-1146), so a failed write shows 'Profile updated' with no rollback and no log.
- FINDING 3 (clearing a field does not save, not fixed): falsy guards in AppContext.updateProfessional (734-736: if patch.company/designation/industry) and updateStudent (811-812: if patch.links?.linkedin/github) mean emptying a field writes nothing - UI shows the empty value until reload restores the old one.
- Test-only fixes made while stabilising: cookie-consent banner accepted before edits (it covered card Save buttons), startEdit tolerates the form auto-opening before the Edit Profile button exists, card scoping by stable index (the pencil disappears once a card enters edit mode), render assertions given 15s.
- NOT committed, NOT pushed (per instruction).

---

## Phase 16 - All three Phase-15 findings fixed + stale ui-integrity selectors repaired (2026-12-10; no SQL executed, no commit, no push)

- FINDING 1 fixed: new database/58-career-prefs-columns.sql adds profiles_job_seeker.career_interests text[] and expected_salary text (NOT run - owner must apply in the Supabase SQL Editor). App side uses the existing probe pattern: careerPrefsSupported() in src/lib/db.ts, conditional select in AppContext load, conditional write in updateStudent, and careerInterests/expectedSalary are read back into student state. Before the SQL is applied the app keeps working and the e2e test prints a KNOWN GAP message; after it lands the same test asserts DB + render.
- FINDING 2 fixed: profile saves are no longer fire-and-forget. updateStudent/updateProfessional now await updateUserProfile + the profile write, return Promise<boolean>, roll back local state and toast.error on failure; AppContext interface types updated to Promise<boolean>. StudentProfile (header, career, job prefs), ProfessionalProfile (header, About) await the result and only show the success toast + close the form when it returns true. Recruiter About save is awaited with an existing catch -> toast.error.
- FINDING 3 fixed: falsy guards replaced with undefined checks so clearing a field persists - AppContext.updateProfessional (company/designation/industry), updateStudent links (linkedin/github), professional name/location; ProfessionalProfile header no longer maps empty college to undefined.
- e2e/tests/profile-e2e.spec.ts: career-prefs test now asserts DB + render when the columns exist (probe via service-role select, KNOWN GAP otherwise); added a new test 'student: clearing a field persists' (set LinkedIn -> DB -> clear -> DB empty -> cold reload -> link gone).
- e2e/pages/ProfilePage.ts: repaired stale selectors from the initial commit - banner was bg-gradient-to-r (banner is now an inline-style div behind the Edit Banner button) and avatar was bg-gradient (GAvatar uses inline backgroundColor). Both now resolve structurally.
- VERIFY: profile-e2e + profile-wiring + toggle-persistence + auto-save-draft = 19/19 PASS (6.8m); ui-integrity 3/3 PASS. Gates: npm run build exit 0; npx eslint src --quiet exit 0.
- NOT committed, NOT pushed (per instruction).

---

## Phase 17 - Mobile card width parity across the app (2026-12-10; no SQL, no commit, no push)

- BUG: mobile content was double-padded. components/layout.tsx:529 already puts px-4 on <main>, so any page adding its own px-4 stacked to 32px and made cards visibly narrower than sibling pages.
- src/pages/TalentSearch.tsx: removed the 6 duplicate px-4 (search row, filter chips, count/sort row, skeleton, empty state, card list). Talent Search cards went 32px -> 16px inset, matching Find Professionals.
- src/pages/RecruiterJobs.tsx (mobile branch 743-1001): removed px-4 from the 4 content containers (post-job row, postings, pipeline, applications).
- src/pages/RecruiterProfile.tsx (mobile branch 143-332): removed px-4 from the 7 content containers (banner overlay, chips row, action row, stats grid, sections). CardContent internal px-4 at :357 is desktop and was left alone.
- src/pages/FindProfessionals.tsx (desktop only, flagged separately): filter rail now xl:block (was lg) + Filters button xl:hidden, and the results grid uses grid-cols-[repeat(auto-fit,minmax(260px,1fr))] so cards never shrink below 260px. Before: 120px cards at 1024, 205px at 1280. After: 2x344 at 1024, 2x316 at 1280, 2x380 at 1600. SkeletonGrid given the matching classes.
- e2e/pages/TalentSearchPage.ts: searchInput now scoped to #main-content. shadcn SidebarInset renders its own <main> around the topbar, so 'input[placeholder*=Search]' matched the global header search (empty) instead of the page search - cross-role-search 3.1/3.2 were failing on that.
- VERIFY (temporary probe, deleted after): 23 mobile routes at 390x844 all report main padding 16px, first card x=16, right edge 374, scrollWidth 390 (no overflow) - i.e. every card uses max width minus one 16px phone margin.
- VERIFY: responsive 21/21 PASS; talent-cards + viewing-as PASS; cross-role-search 2/2 PASS (after the selector fix); profile-e2e recruiter 3/3 PASS; combined earlier run 26 passed / 2 failed -> now all green. Gates: npm run build exit 0; npx eslint src --quiet exit 0.
- NOT committed, NOT pushed (per instruction).

---## Phase 18: Free-tier profile & trust batch (Parts A-D) - 2026-12-10 - NOT committed

All work costs $0; paid-ready features sit behind src/config/features.ts flags, all OFF (Part D).
- Part A (zero-effort profile): src/config/freeEmailProviders.ts; src/lib/profileParser.ts (LinkedIn-PDF/bio/one-sentence parsers, Levenshtein company match); src/lib/companyGuess.ts (work-email-domain -> company suggestion, free providers skipped); src/lib/pdfText.ts (10MB/type validation, pdf.js lazy-imported so the 434KB chunk only loads on use); src/components/SmartFill.tsx (PDF/Paste/One-line, per-field Keep/Replace, "Check this" on low confidence, saves through existing update* paths only); src/components/IsThisYouCard.tsx (mounted in layout.tsx mobile+desktop main; reads dr_confirm_pending; zero writes before Confirm); src/components/ProgressiveChips.tsx (mounted in StudentProfile/ProfessionalProfile/RecruiterProfile, both mobile and desktop roots; once-per-session prompt via sessionStorage). AuthContext.tsx ensureUserRow now stashes the Google role in localStorage dr_signup_role (installed supabase-js signInWithOAuth/signInIdToken accept no options.data) and saves the Google photo from user_metadata; GoogleSignInButton.tsx + Login.tsx pass the selected role into the Google flow.
- Part B (free tiered trust): RequestReferral.tsx - removed the isUnverified hard block (banned/suspended still blocked); red "Request blocked" banners replaced with a neutral "Self-declared professional" trust label; TrustLabel added to both picker rows (mobile+desktop); ProfessionalPublic.tsx gets TrustLabel + VouchButton; db.ts adds canVouch/createVouch wrappers (RPC 42883 -> clean unsupported fallback), fires mark_referral_proven on closed/application_submitted referral updates, and hides company in fetchProfessionals for professionals with hide_company unless the viewer has an accepted referral; Settings.tsx adds a probe-gated "Hide my company name" switch for professionals; new src/components/TrustLabel.tsx (badge levels self-declared/linked/endorsed/proven/verified-employer - server-computed in SQL, client only reads counts).
- SQL - UNVERIFIED-NEEDS-SQL (I never run SQL): database/59-trust-vouches-privacy.sql - vouches + proven_referrals tables with RLS, can_vouch/create_vouch/remove_vouch/mark_referral_proven SECURITY DEFINER functions (explicit search_path, party check), trust recalculation triggers fixing audit X1 (stale trust_scores) + one-time backfill, trust_scores.badge column, profiles_professional.hide_company column, admin_vouch_review view, postcheck queries in the file header/footer. Run order: snapshot -> preflight -> 59 on staging -> postcheck.
- Part C: ScreeningSubmit.tsx video step gated behind isFeatureEnabled('videoScreening') (OFF) - steps collapse to questionnaire/skills/submit with "Video interview not required" copy; no code removed.
- Part D: src/config/features.ts - aiParsing, videoScreening, aiScreeningScore, advancedAnalytics, priorityListing - all OFF, zero external network calls with flags off.
- Tests: new src/lib/profileParser.test.ts, src/lib/companyGuess.test.ts, src/lib/pdfText.test.ts, src/config/features.test.ts (43 unit tests); new e2e/tests/free-tier-spot.spec.ts (flags-off = zero third-party calls; IsThisYouCard = no writes before Confirm).
- VERIFY: npm test -> 102 passed / 3 failed; the 3 are the pre-existing ErrorBoundary Retry failures, proven identical at pristine HEAD via git stash (not from this batch). npm run build exit 0. npx eslint src --quiet exit 0. Playwright: responsive 21/21 PASS (360/390/430/768/1024/1280/1920, no horizontal overflow, nav/padding/container checks) + free-tier-spot 2/2 PASS (zero third-party calls; zero writes before Confirm).
- UNVERIFIED-NEEDS-SQL: all Part B behavior (vouch tables, proven counts, badge levels, hide_company, X1 trigger fix) until 59-trust-vouches-privacy.sql postcheck results are pasted back.
- NOT committed, NOT pushed (per instruction).
---## Phase 18 SQL postcheck results - 2026-12-10 - FT7 VERIFIED

database/59-trust-vouches-privacy.sql ran in the Supabase SQL Editor (project main / PRODUCTION) with "Success. No rows returned" (backfill DO block, expected). Postchecks, run one statement at a time:
1) professionals without a trust_scores row = 0 (backfill covered everyone).
2) badge groups = self-declared x 8 (no linked/vouch/proven/verified-employer yet - correct for current data).
3) trust_scores rows with calculated_at older than 1 day = 0 -> audit item X1 (stale trust) is fixed; triggers + backfill are live.
4) profiles_professional.hide_company column exists = 1.
5) tables vouches + proven_referrals exist (2 rows); routines create_vouch, can_vouch, mark_referral_proven exist (3 rows).
6) SELECT * FROM admin_vouch_review as a normal user = 0 rows (admin-gated view behaves for non-admins).
NOT exercised (deliberately - no test data in production): create_vouch/mark_referral_proven runtime behavior, RLS as a second user, admin-row view. FT12 also flipped to VERIFIED (commit 74c5953 pushed).