# T1 — Test Data List

**Created:** 2026-12-06 (audit checklist item T1)
**Purpose:** inventory of every test/audit artifact in the live database so cleanup is a deliberate, evidenced decision — not a guess.
**Status legend:** `NEEDS CLEANUP` = safe-to-delete test row · `KEEP` = verification fixture still used by e2e/audit runs · `KEEP (audit)` = immutable trail by design · `LIVE COUNT PENDING` = will be enumerated from the admin session.

## 1. Rows created by audit testing — NEEDS CLEANUP

| # | Table | Marker / count | Created by | Cleanup |
|---|---|---|---|---|
| 1 | `password_history` | 2 rows (both stored passwords of the test user) | M8 SQL T1 + REST 204 (`database/50-wire-m8-features.sql`) | `DELETE FROM password_history;` (deny-all table → SQL as owner) |
| 2 | `suspicious_activity` | ≥1 with `source = 'm8-test'`, plus organic trigger rows from audit browsing (`bulk_login`, `data_scraper`, `mass_referral` — counts 4/2/1 at M8 time and grown since) | M8 trigger wiring + e2e browsing | `DELETE FROM suspicious_activity WHERE source IN ('m8-test','bulk_login','data_scraper','mass_referral','rapid_screening');` — or truncate wholesale if prod has no real traffic yet (live count decides) |
| 3 | `session_invalidations` | 1 row (`reason` = `M8 test kick`) | M8 browser kick demo | `DELETE FROM session_invalidations;` |
| 4 | `role_change_requests` | T4 test request (created → approved → role restored) + possible E4 duplicate-pending attempt | R4 SQL proof (`database/53-t-evidence-rows.sql`, `54`) | `DELETE FROM role_change_requests;` (live count pending) |

## 2. Data mutations (no row to delete — state to be aware of)

| Table / field | What changed | Notes |
|---|---|---|
| `trust_scores` | 6 visible professionals forced to **54 / provisional** during X1 verification | Deliberate outcome of the X1 fix (neutral priors) — these are the *corrected* scores, not junk. Do not "restore". |
| `referrals` | e2e referral `dc301e81` flipped `accepted → pending → accepted` across C8/C9 tests | Ended in its original `accepted` state. KEEP (fixture). |

## 3. Already cleaned by earlier cleanup files (no action)

| Rows | Cleaned by |
|---|---|
| notification probe rows (C8) | `database/40-cleanup-probe-rows.sql`, `database/41-cleanup-c8-test-rows.sql` |
| `trust_score_adjustments` test row (1 organic row kept) | `database/43-cleanup-tsa-test-row.sql` |
| C9 award + tsa ×2 + state_history + notification test rows | `database/45-cleanup-c9-test-rows.sql` |
| `profile_drafts` probe rows | `database/48-*.sql` postcheck |
| M5 probe message (row `1ef02c15…`) | deleted as final proof of M5 |
| C2 `job_alerts` test row (`8c0ccb72…`) | deleted in-browser during C2 |

## 4. Verification fixtures — KEEP

| Fixture | Ids / markers |
|---|---|
| e2e accounts | student `824be535…` (e2e-student@directrefer.test), recruiter `3945d42f…`, professional `cd01ca31…` — password `TestPass123!` |
| Owner admin | `df5f77ff…` (ayushmalpani479@gmail.com) |
| Fixture content | QA Audit Test Role job `738b696a…`, e2e referral `dc301e81…`, 1 application, 8 referrals, e2e conversation/messages, CompanyTeam roster row |

## 5. KEEP (audit) — immutable by design

- `state_history` — V2 immutable audit trail; test-flow transitions are legitimate trail entries.
- `email_delivery_log`, `error_logs` — operational logs (unless the audit wants a fresh start; live count decides).

## 6. Live enumeration (admin session) — PENDING

To be filled from the owner-admin browser session: exact row counts for every table above plus `announcements`, `nps_responses`, `utm_events`, `screening_attempts`, `job_pipeline`, `referral_incentives`, `messages`, `conversations`, `notifications` — each classified NEEDS CLEANUP / KEEP with the marker that distinguishes test from organic rows.
