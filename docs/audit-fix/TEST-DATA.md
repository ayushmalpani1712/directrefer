# T1 â€” Test Data List

**Created:** 2026-12-06 (audit checklist item T1)
**Purpose:** inventory of every test/audit artifact in the live database so cleanup is a deliberate, evidenced decision â€” not a guess.
**Status legend:** `NEEDS CLEANUP` = safe-to-delete test row Â· `KEEP` = verification fixture still used by e2e/audit runs Â· `KEEP (audit)` = immutable trail by design Â· `LIVE COUNT PENDING` = will be enumerated from the admin session.

## 1. Rows created by audit testing â€” NEEDS CLEANUP (live re-count 2026-12-09)

| # | Table | Marker / count (2026-12-09) | Created by | Cleanup |
|---|---|---|---|---|
| 1 | `password_history` | **0 rows** â€” already clean | M8 SQL T1 + REST 204 (`database/50-wire-m8-features.sql`) | no action |
| 2 | `suspicious_activity` | **315 rows, all unresolved**: `bulk_login` 177, `data_scraper` 135, `mass_referral` 3, `m8-test` **0**, `rapid_screening` 0. Column is `activity_type` â€” the old `source` column **does not exist** (previous SQL below was wrong) | M8 trigger wiring + audit browsing; no organic prod traffic | `DELETE FROM suspicious_activity;` wholesale (every row is audit-era) â€” see Â§7 |
| 3 | `session_invalidations` | **0 rows** â€” already clean | M8 browser kick demo | no action |
| 4 | `role_change_requests` | **0 rows** â€” already clean | R4 SQL proof (`database/53-t-evidence-rows.sql`, `54`) | no action |

## 2. Data mutations (no row to delete â€” state to be aware of)

| Table / field | What changed | Notes |
|---|---|---|
| `trust_scores` | 6 visible professionals forced to **54 / provisional** during X1 verification | Deliberate outcome of the X1 fix (neutral priors) â€” these are the *corrected* scores, not junk. Do not "restore". |
| `referrals` | e2e referral `dc301e81` flipped `accepted â†’ pending â†’ accepted` across C8/C9 tests | Ended in its original `accepted` state. KEEP (fixture). |

## 3. Already cleaned by earlier cleanup files (no action)

| Rows | Cleaned by |
|---|---|
| notification probe rows (C8) | `database/40-cleanup-probe-rows.sql`, `database/41-cleanup-c8-test-rows.sql` |
| `trust_score_adjustments` test row (1 organic row kept) | `database/43-cleanup-tsa-test-row.sql` |
| C9 award + tsa Ã—2 + state_history + notification test rows | `database/45-cleanup-c9-test-rows.sql` |
| `profile_drafts` probe rows | `database/48-*.sql` postcheck |
| M5 probe message (row `1ef02c15â€¦`) | deleted as final proof of M5 |
| C2 `job_alerts` test row (`8c0ccb72â€¦`) | deleted in-browser during C2 |

## 4. Verification fixtures â€” KEEP

| Fixture | Ids / markers |
|---|---|
| e2e accounts | student `824be535â€¦` (e2e-student@directrefer.test), recruiter `3945d42fâ€¦`, professional `cd01ca31â€¦` â€” password `<redacted-test-password>` |
| Owner admin | `df5f77ffâ€¦` (ayushmalpani479@gmail.com) |
| Fixture content | QA Audit Test Role job `738b696aâ€¦`, e2e referral `dc301e81â€¦`, 1 application, 8 referrals, e2e conversation/messages, CompanyTeam roster row |

## 5. KEEP (audit) â€” immutable by design

- `state_history` â€” V2 immutable audit trail; test-flow transitions are legitimate trail entries.
- `email_delivery_log`, `error_logs` â€” operational logs (unless the audit wants a fresh start; live count decides).

## 6. Live enumeration â€” DONE (service-role read-only, 2026-12-09)

Method: `HEAD /rest/v1/<table>` + `Prefer: count=exact` as service role (reads only). Re-run after `scripts/smoke-probe.js` proved **zero rows written** by the probe (`password_history`/`session_invalidations`/`role_change_requests` = 0, `notifications` = 2, `suspicious_activity` = 315, `state_history` = 4, `admin_logs` = 77 â€” all unchanged). Auth: **39 auth users / 38 `public.users` / 5 `*@directrefer.test`** (fixtures + owner).

| Table | Rows | Classification (distinguishing marker) |
|---|---|---|
| `password_history` | 0 | already clean (Â§1.1) |
| `session_invalidations` | 0 | already clean (Â§1.3) |
| `role_change_requests` | 0 | already clean (Â§1.4) |
| `suspicious_activity` | 315 (bulk_login 177 / data_scraper 135 / mass_referral 3; all `resolved=false`) | **NEEDS CLEANUP** â€” all audit-era; wholesale `DELETE` (Â§7) |
| `announcements`, `nps_responses`, `referral_incentives`, `screening_attempts`, `screening_references`, `job_pipeline`, `matches`, `reports`, `job_skills`, `bookmarks`, `profile_history`, `job_alerts`, `verification_requests` | 0 each | clean |
| `applications` | 1 | **NEEDS CLEANUP** â€” the row *is* T1 target `a3b4eefd` (Â§7) |
| `jobs` | 5 | 1 of 5 **NEEDS CLEANUP** â€” T1 target `738b696a` (Â§7); other 4 KEEP |
| `job_bookmarks` | 1 | **NEEDS CLEANUP** â€” points at T1 job `738b696a` (row `71ce5477â€¦`) |
| `conversations` | 13 | 1 of 13 **NEEDS CLEANUP** â€” T1 target `baa05b71`; other 12 = owner/organic KEEP |
| `messages` | 12 | 5 of 12 **NEEDS CLEANUP** â€” T1 conversation's QA messages (mandate said **4**, live = **5**: extra `C3 dedupe test 1796017174004`, 2026-11-30). 1 further test row optional: `C3 realtime 1796097529626` (conversation `43206253â€¦`). Other 6 = owner's own messages KEEP |
| `referrals` | 8 | KEEP per Â§4 â€” except T1 target `dc301e81` (Â§7). Optional pair: two 2026-12-04 test-era `pending` rows (`c3113f77`, `8497fa8b`) + their 2 notifications (below) |
| `notifications` | 2 | both `referral_request`, entity-linked to the two 12-04 test referrals â†’ delete together with them, or KEEP with Â§4 fixtures (owner's call) |
| `state_history` | 4 | KEEP (Â§5) â€” except application trail row `b923b9dcâ€¦` for `a3b4eefd` (optional delete with the application, Â§7) |
| `trust_scores` | 7 | KEEP (Â§2 corrected 54/provisional scores) |
| `trust_score_adjustments` | 1 | KEEP (organic, kept by file 43) |
| `profile_drafts` | 5 | optional cleanup â€” autosave scratch for owner + old/test accounts incl. deleted user `f945eccfâ€¦`; transient by nature |
| `users` (public) | 38 | KEEP â€” 5 e2e fixtures + owner admin + pre-launch organic signups |
| `companies` / `company_members` | 19 / 5 | KEEP (incl. E2E Test Recruiter roster row) |
| `profiles_job_seeker` / `profiles_professional` / `profiles_recruiter` | 32 / 9 / 4 | KEEP |
| `public_profiles` (view) | 38 | derived â€” no action |
| `profile_skills` | 10 | KEEP (e2e/pro skill rows) |
| `skills` / `screening_criteria` | 67 / 21 | KEEP (seed data) |
| `professional_capacities` | 7 | KEEP |
| `notification_preferences` | 105 | KEEP (per-user config) |
| `platform_settings` | 14 | KEEP (feature flags: oauth/email/maintenance/rate limitsâ€¦) |
| `invites` | 2 | KEEP (owner's own codes `dr-df5f77ff-*`, 0 uses) |
| `utm_events` | 2 | KEEP (analytics) |
| `admin_logs` | 77 | KEEP (admin audit trail) |
| `error_logs` | 6 | KEEP or clear â€” 6 old `updateProfessional` errors (2026-08-29); owner's call |
| `email_delivery_log` | **table absent** (REST 404) | Â§5 correction â€” never existed live; no action |
| auth users | 39 | KEEP (5 `*@directrefer.test` fixtures incl. the 3 e2e accounts + owner + organic) |

## 7. T1 cleanup SQL â€” DELIVERED, NOT RUN (2026-12-09)

Supersedes Â§4's KEEP for the four IDs below (Phase 10 instruction). Every ID was verified live (service-role read probes, 2026-12-09) before writing this SQL. **Run nothing until the owner reviews it** â€” paste into Supabase Dashboard â†’ SQL Editor (runs as `postgres`, RLS bypassed); each DELETE states its expected count.

```sql
-- â”€â”€ 0. VERIFY (read-only) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
SELECT 'job' AS what, id, title, status FROM jobs
 WHERE id = '738b696a-4cd8-4ed9-bd34-c7d46717a5dc';        -- expect 1: "QA Audit Test Role"
SELECT 'application' AS what, id, job_id, candidate_id, status FROM applications
 WHERE id = 'a3b4eefd-6d60-4f76-918b-e3c7d87afe6a';        -- expect 1: submitted
SELECT 'referral' AS what, id, requester_id, professional_id, status FROM referrals
 WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd';        -- expect 1: accepted
SELECT 'conversation' AS what, id, user_a_id, user_b_id FROM conversations
 WHERE id = 'baa05b71-e117-4473-8ba5-7ecb55002edc';        -- expect 1
SELECT 'messages' AS what, id, content, created_at FROM messages
 WHERE conversation_id = 'baa05b71-e117-4473-8ba5-7ecb55002edc'
 ORDER BY created_at;                                      -- expect 5 rows (mandate said 4 â€” live has 5)
SELECT 'account-auth' AS what, id, email FROM auth.users
 WHERE email = 'e2e-audit-20261127@directrefer.test';      -- expect 0 ROWS: matches nothing
SELECT 'account-public' AS what, id, email FROM public.users
 WHERE email = 'e2e-audit-20261127@directrefer.test';      -- expect 0 ROWS: matches nothing

-- â”€â”€ 1. application + its state_history trail â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
DELETE FROM state_history
 WHERE entity_type = 'application'
   AND entity_id = 'a3b4eefd-6d60-4f76-918b-e3c7d87afe6a'; -- expect 1 (row b923b9dcâ€¦)
DELETE FROM applications
 WHERE id = 'a3b4eefd-6d60-4f76-918b-e3c7d87afe6a';        -- expect 1

-- â”€â”€ 2. job + dependents (dependency counts verified 0 except bookmark) â”€
DELETE FROM job_bookmarks
 WHERE job_id = '738b696a-4cd8-4ed9-bd34-c7d46717a5dc';    -- expect 1 (row 71ce5477â€¦)
DELETE FROM job_skills
 WHERE job_id = '738b696a-4cd8-4ed9-bd34-c7d46717a5dc';    -- expect 0 (guard)
DELETE FROM jobs
 WHERE id = '738b696a-4cd8-4ed9-bd34-c7d46717a5dc';        -- expect 1

-- â”€â”€ 3. referral (referral_incentives / state_history / notifications = 0) â”€
DELETE FROM referral_incentives
 WHERE referral_id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd'; -- expect 0 (guard)
DELETE FROM referrals
 WHERE id = 'dc301e81-55c9-48d9-87b2-95d7741e14dd';        -- expect 1

-- â”€â”€ 4. conversation + its QA messages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
DELETE FROM messages
 WHERE conversation_id = 'baa05b71-e117-4473-8ba5-7ecb55002edc'; -- expect 5
DELETE FROM conversations
 WHERE id = 'baa05b71-e117-4473-8ba5-7ecb55002edc';        -- expect 1

-- â”€â”€ 5. account e2e-audit-20261127@directrefer.test â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- NOTHING TO RUN: 0 rows in auth.users AND public.users (verified above).
-- It was the C4 throwaway, already deleted by database/31-delete-account-rpc.sql
-- (only repo references: 31-delete-account-postcheck.sql:9, 31-delete-account-rpc.sql:50).

-- â”€â”€ 6. POST-VERIFY (expect 0) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
SELECT (SELECT count(*) FROM jobs          WHERE id='738b696a-4cd8-4ed9-bd34-c7d46717a5dc')
     + (SELECT count(*) FROM applications  WHERE id='a3b4eefd-6d60-4f76-918b-e3c7d87afe6a')
     + (SELECT count(*) FROM referrals     WHERE id='dc301e81-55c9-48d9-87b2-95d7741e14dd')
     + (SELECT count(*) FROM conversations WHERE id='baa05b71-e117-4473-8ba5-7ecb55002edc')
     + (SELECT count(*) FROM messages      WHERE conversation_id='baa05b71-e117-4473-8ba5-7ecb55002edc')
     + (SELECT count(*) FROM state_history WHERE entity_id='a3b4eefd-6d60-4f76-918b-e3c7d87afe6a')
     + (SELECT count(*) FROM job_bookmarks WHERE job_id='738b696a-4cd8-4ed9-bd34-c7d46717a5dc')
     AS remaining;                                          -- expect 0
```

Optional companion cleanups (same session, separate decisions â€” see Â§6 markers):

```sql
DELETE FROM suspicious_activity;  -- expect 315 (all audit-era; Â§1.2)
-- optional test-era pair:
-- DELETE FROM notifications WHERE id IN ('5c976a56-b0e6-4e2f-9c4b-6ec2917f5691','01da9ed8-6aaa-48e8-ace6-f30c41f16e53'); -- expect 2
-- DELETE FROM referrals WHERE id IN ('c3113f77-445b-4b48-a373-db63f83b5a7e','8497fa8b-eb55-4ca3-bc38-589866a8d4e5');     -- expect 2
```
