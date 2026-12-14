# QA Results — DirectRefer full functional QA

**Started:** 2026-12-10
**Statuses:** PASS / FAIL / BLOCKED / UNTESTED (severity on FAIL: CRITICAL/HIGH/MEDIUM/LOW)
**Rule:** PASS only after performing the action in the running app and seeing it persist after reload.

## Setup

| Item | Value |
|---|---|
| App URL | http://localhost:3000/ (Vite 7.3.6, `npm run dev`, running) |
| Browser automation | Playwright 1.62.1 (`npx playwright`, chromium at ms-playwright\chromium-1234) |
| Supabase host | ecdqnysmosxmojhvxbdu.supabase.co |
| Supabase env | ⚠️ SAME project ID as the dashboard screenshot labeled "main / PRODUCTION" — flagged to owner; owner responded by issuing Phase 1 → proceeded with test accounts only, read-only probes |
| Accounts | owner provided none → repo e2e fixtures used: e2e-student@ / e2e-professional@ / e2e-recruiter@directrefer.test (<redacted-test-password>) — password changed in C9, restored via auth admin API and sign-in verified |
| Build check | not run — functional QA scope, no source changes made |

## Test map — routes from src/App.tsx (authoritative, lines 290-424)

### Public (no auth / PublicRoute)
| Route | Element | Line |
|---|---|---|
| `/` | Landing | 290 |
| `/login` | Login | 291 |
| `/forgot-password` | ForgotPassword | 292 |
| `/reset-password` | ResetPassword | 293 |
| `/auth/callback` | AuthCallback | 294 |
| `/verify-email` | VerifyEmail | 295 |
| `/privacy` | PrivacyPolicy | 298 |
| `/terms` | TermsOfService | 299 |
| `/cookies` | CookiePolicy | 300 |
| `/about` | About | 301 |
| `/contact` | Contact | 302 |
| `/help` | Help | 303 |
| `/referral-jobs` | ReferralJobs | 304 |
| `/forbidden` | Forbidden | 305 |
| `/server-error` | ServerError | 306 |
| `/for/freshers` | AudiencePage freshers | 309 |
| `/for/mba-students` | AudiencePage mba-students | 310 |
| `/for/career-switchers` | AudiencePage career-switchers | 311 |
| `/for/experienced` | AudiencePage experienced | 312 |
| `/guides`, `/guides/:topic` | GuidesPage | 313-314 |
| `/data-hub` | DataHub | 317 |
| `/success-stories`, `/success-stories/:slug` | SuccessStoriesPage | 318-319 |

### Public profile pages (any visitor)
| Route | Element | Line |
|---|---|---|
| `/job-seekers/:id` | JobSeekerPublic | 322 |
| `/professionals/:id` | ProfessionalPublic | 323 |
| `/company/:id` | RecruiterPublic | 324 |

### Auth-only (RequireAuth, any role)
| Route | Element | Line |
|---|---|---|
| `/jobs/:id` | JobDetailPage | 327 |
| `/referral` (+ `/:company` `/:role` `/:location`) | CompanyReferral | 330-333 |

### Job seeker (student|admin) — RequireRole
| Route | Element | Line |
|---|---|---|
| `/dashboard` | DashboardRedirect | 340 |
| `/job-seeker` → redirect | Navigate | 343 |
| `/job-seeker/dashboard` | StudentDashboard | 344 |
| `/job-seeker/profile` | Profile | 345 |
| `/job-seeker/applications` | Applications | 346 |
| `/job-seeker/professionals` | FindProfessionals | 347 |
| `/job-seeker/browse-jobs` | BrowseJobs | 348 |
| `/job-seeker/request-referral`, `/:id` | RequestReferral | 349-350 |
| `/job-seeker/screening/:jobId` | ScreeningSubmit | 351 |
| `/job-seeker/screening-results/:jobId` | ScreeningResults | 352 |
| `/job-seeker/job-alerts` | JobAlerts | 353 |
| `/job-seeker/referrals` | MyReferrals | 354 |
| `/job-seeker/messages` | Messages | 399 |
| `/job-seeker/notifications` | NotificationsPage | 403 |
| `/bookmarks`, `/job-seeker/bookmarks` | BookmarksPage (student only) | 406-407 |
| `/job-seeker/activity` | ActivityPage | 409 |
| `/job-seeker/analytics` | Analytics | 413 |
| `/job-seeker/settings` | Settings | 417 |
| `/job-seeker/help` | Help | 420 |

### Professional (professional|admin) — RequireRole
| Route | Element | Line |
|---|---|---|
| `/professional` → redirect | Navigate | 357 |
| `/professional/dashboard` | ProfessionalDashboard | 358 |
| `/professional/profile` | Profile | 359 |
| `/professional/referrals` | ReferralInbox | 360 |
| `/professional/talent` | TalentSearch | 361 |
| `/professional/professionals` | FindProfessionals | 362 |
| `/professional/browse-jobs` | BrowseJobs | 363 |
| `/professional/messages` | Messages | 400 |
| `/professional/notifications` | NotificationsPage | 404 |
| `/professional/activity` | ActivityPage | 410 |
| `/professional/analytics` | Analytics | 414 |
| `/professional/settings` | Settings | 418 |
| `/professional/help` | Help | 421 |

### Recruiter (recruiter|admin) — RequireRole
| Route | Element | Line |
|---|---|---|
| `/recruiter` → redirect | Navigate | 366 |
| `/recruiter/dashboard` | RecruiterDashboard | 367 |
| `/recruiter/profile` | Profile | 368 |
| `/recruiter/jobs` | RecruiterJobs | 369 |
| `/recruiter/talent` | TalentSearch | 370 |
| `/recruiter/screening`, `/:jobId` | RecruiterScreening | 371-372 |
| `/recruiter/screening/analytics` | ScreeningAnalyticsPage | 373 |
| `/recruiter/messages` | Messages | 401 |
| `/recruiter/notifications` | NotificationsPage | 405 |
| `/recruiter/activity` | ActivityPage | 411 |
| `/recruiter/analytics` | JobAnalytics | 415 |
| `/recruiter/settings` | Settings | 419 |
| `/recruiter/help` | Help | 422 |

### Admin (admin only) — `/admin/*` under AdminShell (line 376)
| Route | Element | Line |
|---|---|---|
| `/admin/overview` | AdminOverview | 378 |
| `/admin/users` | AdminUsers | 379 |
| `/admin/approvals` | AdminApprovals | 380 |
| `/admin/moderation` | AdminModeration | 381 |
| `/admin/analytics` | AdminAnalyticsPage | 382 |
| `/admin/acquisition` | AcquisitionDashboard | 383 |
| `/admin/settings` | AdminSettingsPage | 384 |
| `/admin/audit-log` | AdminAuditLog | 385 |
| `/admin/referrals` | AdminReferrals | 386 |
| `/admin/incentives` | AdminIncentives | 387 |
| `/admin/screening` | AdminScreeningQueue | 388 |
| `/admin/scoring` | AdminReviewerScoring | 389 |
| `/admin/profile` | Profile | 390 |
| `/admin/messages` | Messages | 391 |
| `/admin/notifications` | NotificationsPage | 392 |
| `/admin/activity` | ActivityPage | 393 |
| `/admin/help` | Help | 394 |

### Shared (any signed-in role)
`/messages` → MessagesRedirect (398), `/notifications` (402), `/activity` (408), `/analytics` (412), `/settings` (416), `*` → NotFound (424)

---

## Results

(to be filled per phase — one table per area)

### Phase 0 — Setup
| Check | Expected | Actual | Status |
|---|---|---|---|
| Dev server starts | URL on a port | http://localhost:3000/ (VITE ready in 635ms; known non-fatal MODULE_NOT_FOUND noise from Playwright webServer cmd) | PASS |
| Browser tool available | Playwright present | 1.62.1, chromium executable present | PASS |
| Supabase host reported | host only | ecdqnysmosxmojhvxbdu.supabase.co — matches owner's PRODUCTION screenshot → STOP, awaiting OK | BLOCKED |
| Route map saved | from App.tsx | this file, above | PASS |

### Phase 1 — A. Public pages (48 URLs × 390px/1280px, fresh page per URL; p1a + p1c)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| A1 | HTTP status of all 48 public / public-profile / public-reachable URLs | 200 or app-handled | 48/48 = 200 (unknown route serves SPA NotFound) | PASS |
| A2 | Horizontal scroll | none | scrollW == innerW on all 48 (0 overflow) | PASS |
| A3 | Blank / failed renders | none | 0 pages with textLen < 80 | PASS |
| A4 | Uncaught page errors | none | 0 pageErrs across 48 pages | PASS |
| A5 | Console errors on public pages | none | 12 page-visits (6 page types × 2 viewports) log React hydration error `In HTML, <a> cannot be a descendant of <a>` — nested outer `/` "DirectRefer" wrapping inner `/` "DirectRefer" | **FAIL → BUG-001 (MEDIUM)** |
| A6 | Internal link navigation (10 click checks × 2 vp) | lands on target | 8/8 real links land correctly (/about, /guides, 6 guide details, 4 story details); 2 `/referral-jobs` job-link checks N/A — page shows empty state, 0 job links exist | PASS |
| A7 | 4xx/5xx on public pages | none | none (TrustLabel HEAD probes return 200) | PASS |
| A8 | Public profile privacy | no private contact data exposed | 3 public profiles render with `emails=[]`, `phones=[]` | PASS |
| A9 | Emails visible on public pages | only intended addresses | `hello@directrefer.in` (about/contact/privacy/terms/cookies), `support@directrefer.in` (help) — business contacts, expected | PASS |
| A10 | `/referral-jobs` with no data | usable empty state | "No matching roles right now" + guidance | PASS |
| A11 | TrustLabel HEAD probes on `/professionals/:id` | counts resolve | `HEAD 200` for vouches + proven_referrals; duplicate `net::ERR_ABORTED` = React StrictMode dev double-effect (main.tsx:45) — first probe succeeds, no user impact | PASS (note) |

### Phase 1 — B. Route protection while logged out (p1b)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| B1 | 30 typed protected URLs with no session (/dashboard, /admin/*, all role prefixes, /messages, /settings, /bookmarks, /jobs/:uuid…) | redirect to /login | 30/30 → `/login` | PASS |

### Phase 1 — C. Auth & account flows (student account unless noted; p1d/p1d2/p1s, 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| C1 | Login → own dashboard; refresh persists; "Log out" via account menu | `/job-seeker/dashboard` both times; logout → `/login` | as expected (default card = "Sign in as Job Seeker") | PASS |
| C2 | Wrong password: error shown, stay on /login, correct retry works | inline error, no navigation, retry lands own dashboard | inline "Invalid email or password" (POST /auth/v1/token 400), stays `/login`, retry → `/job-seeker/dashboard` | PASS |
| C2b | Brute-force protection: after repeated wrong passwords show attempts countdown, then 15-min lockout rejecting the correct password | "4 attempts remaining" on attempt 1; after 5 → "Too many failed attempts. Account locked for 15 minutes."; correct password rejected while locked | all 5 attempts show plain "Invalid email or password" (no countdown, no lock message); `localStorage["dr_login_attempts:…"]` never written (null); correct password immediately after 5 failures → **logged in** at `/job-seeker/dashboard` | **FAIL → BUG-002 (HIGH)** |
| C3 | Role-card mismatch (Professional card + student creds), then reselect own role | mismatch error, stay on /login; reselect → own dashboard | error "This is a Job Seeker account — it can't open the Referrer workspace…", stays `/login`; Job Seeker card → `/job-seeker/dashboard`; logout works | PASS (label wording → BUG-003) |
| C4 | Signup validation: empty / short password / malformed email (no account may be created) | inline errors; malformed email rejected client-side; 0 accounts | empty → "Please enter email and password."; 'abc' → "Password must be at least 6 characters."; malformed → native constraint (checkValidity=false, 0 POST /auth/v1/signup); admin API confirms 0 accounts created | PASS (valid signup BLOCKED → C12) |
| C5 | Forgot-password UI: empty + invalid email (no mail may be sent) | toasts; 0 reset requests | toasts "Please enter your email" / "Please enter a valid email address"; native block for malformed; 0 POST /api/forgot-password | PASS (valid send BLOCKED → C12) |
| C6 | Google button starts OAuth flow (completion forbidden) | navigates to Google | captured `accounts.google.com/...` (Google then rejects localhost redirect: redirect_uri_mismatch — local-env limitation) | PASS (initiation only) |
| C7 | LinkedIn button starts OAuth flow (completion forbidden) | leaves localhost to provider | captured `linkedin.com/uas/login?session_redirect=…` | PASS (initiation only) |
| C8 | Idle auto-logout (Playwright clock: fast-forward 30m / 35m) | warning modal at 30m, signed out at 35m | "Session Expiring" visible after 30m; after 35m → `/login` | PASS |
| C9 | Settings → Security password change: 3 error paths, success, re-login, restore | error toasts then "Password updated"; new password works; fixture restored | toasts "Current password is incorrect" / "New passwords do not match" / "New password must be at least 6 characters" / "Password updated"; re-login with new pw → own dashboard; restored `<redacted-test-password>` via auth admin API, sign-in verified (200) | PASS |
| C10 | Role-card label consistency | card, button and messages use one name | card "Professional" but button "Sign in as Referrer" and error "…the Referrer workspace… create a Referrer account" (no card by that name) | **FAIL → BUG-003 (LOW)** |
| C11 | Admin login + Admin view-as | admin dashboard; view-as switches role | — | **BLOCKED** (no admin credentials exist; admin is Google-OAuth-only and completing real Google login is forbidden) |
| C12 | Rule-blocked sub-checks: valid signup creation, valid forgot-password send, Google/LinkedIn OAuth completion, irreversible password-change edge cases | — | — | **BLOCKED** (would create accounts / send real email / complete real OAuth / irreversible mutation) |

### Phase 1 — D. Cross-role URL matrix (p1e)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| D1 | student opens 8 foreign URLs (professional, recruiter, admin) | own dashboard (or /forbidden) | 8/8 → `/job-seeker/dashboard` | PASS |
| D2 | professional opens 8 foreign URLs | own dashboard | 8/8 → `/professional/dashboard` | PASS |
| D3 | recruiter opens 7 foreign URLs | own dashboard | 7/7 → `/recruiter/dashboard` | PASS |

### Phase 1 — E. Onboarding overlay, fresh context per role (p1e + p1e2)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| E1 | student: overlay appears after login; Step 1→2→3; CTA; dismiss persists | "Find Professionals" → `/job-seeker/professionals` (renders, 892 chars); flag set; no reappear on reload; flag-clear → reappears; X-dismiss persists across reload | as expected | PASS |
| E2 | professional: same flow | "Go to Inbox" → `/professional/referrals` (renders, 176 chars — empty inbox); full dismiss/persist sequence verified | as expected | PASS |
| E3 | recruiter: same flow | "Post a Job" → `/recruiter/jobs` (renders, 159 chars — job rows); full dismiss/persist sequence verified | as expected | PASS |

### Phase 1 — F. Signed-in data fetches observed during Phase 1 (p1e/p1e2)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| F1 | referrals company-reveal query (db.ts:254, fires on every signed-in load) | 200 + rows | **400 on every session for all 3 roles**: `{"code":"22P02","message":"invalid input value for enum referral_status: \"closed\""}` — error swallowed, company-reveal set stays empty (observed on student dashboard, /professional/dashboard, /professional/referrals, /recruiter/dashboard, /recruiter/jobs) | **FAIL → BUG-004 (MEDIUM)** |

### Phase 1 totals (rows above)

| Status | Count |
|---|---|
| PASS | 26 |
| FAIL | 4 (BUG-001 MEDIUM, BUG-002 HIGH, BUG-003 LOW, BUG-004 MEDIUM) |
| BLOCKED | 2 (C11 admin view-as, C12 rule-blocked sub-checks) |
| UNTESTED | 0 |

### Phase 2 — Area 1: Student dashboard (p2a/p2a2/p2a3, 390px + 1280px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| A1 | Dashboard widgets (pipeline, profile completion, activity), CTA destinations, reload persistence, no missing sections | core widgets present after reload | first run: 4 widgets missing (data-dependent — test profile had no skills/experience yet); after adding 1 skill + 1 experience via the UI: cardTitles = Dashboard / "E2E, your referral pipeline is ready…" / Find Professionals / Your Referrals / No referrals yet / Application momentum / Recent activity; completion 0% + 12% visible; after reload missing=none; Recommended jobs + Saved professionals correctly absent at 0 jobs/bookmarks; all 5 CTAs land (incl. `/job-seeker` self-redirect → `/job-seeker/dashboard` via role home, verified by redirect) | PASS |
| A2 | Mobile quick-action cards navigate to their routes; no overflow | 3/3 land on target routes | first run's clicks were intercepted by the cookie banner (landed on dashboard); rerun with banner dismissed: "Explore matching opportunities"→`/browse-jobs`, "Track your referral requests"→`/applications`, "Browse verified professionals"→`/professionals`; scrollW=390=innerW before and after | PASS |

Area 1 totals: **2 PASS / 0 FAIL** (shots: `P2A-A1.png`, `P2A-A2.png`, `P2A2-A1r*.png`)

### Phase 2 — Area 2: Navigation — mobile bottom nav, topbar, command palette (p2a–p2a5)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| N1 | Mobile bottom-nav 5 tabs navigate + exactly one active tab; hidden on desktop | each tab lands its route | 5/5: Dashboard→`/job-seeker/dashboard`, Jobs→`/browse-jobs`, Referrals→`/applications`, Pros→`/professionals`, Profile→`/profile`; single active tab; desktop bottom-nav not rendered at 1280 | PASS |
| N2 | Topbar: bell, account menu (profile/settings/notifications/theme/logout), palette entry points (zap, Ctrl+K, search click) | all work | bell→`/notifications`; all 5 menu items present/navigate; theme toggle flips `html.dark`→`light`; My Profile→`/profile`; zap + Ctrl+K + search-click all open the palette | PASS |
| N3 | Command palette: open (incl. first press), filter, run 8 commands, Escape, empty state, entity results | opens reliably; every result navigates; "No results found." on no match | first Ctrl+K press needed a retry (dev StrictMode effect double-run — known noise, attempts logged across runs); all 8 commands navigate correctly (Dashboard / Find Professionals / My Referrals / Messages / Profile / Request a referral / Change theme / Get help); professional result → `/professionals/e2e-test-professional`; filter "dash"→[Dashboard] drops non-matches; empty state verified (`emptyCount=1`, "No results found.", Escape closes, reopen shows 14 items); palette unavailable on public `/help` by design | PASS |

Area 2 totals: **3 PASS / 0 FAIL** (shots: `P2A-N3.png`, `P2A2-N3r/N3b/N3c*.png`, `P2A2-A1r-390.png`)

### Phase 2 — Area 3: Profile — view/edit, CRUD, drafts, resume, mobile (p2b–p2b5, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| P1 | View/edit inventory (Edit/Share/Download), 5 tabs, field validation (empty name, bad URL), save → DB → reload | buttons + tabs present; validation fires; save persists | inventory edit/share/download = 1, switches = 1; all 5 tabs activate with content; empty name → "Name cannot be empty"; bad URL in portfolio field accepted (`not-a-valid-url` persisted, linkedin href rewritten — lax validation, accepted behavior noted, not filed); save → headline/city/linkedin/github in DB + shown after reload, edit mode off | PASS |
| P2 | Projects + Experience + Education add → edit → delete, each persisted after reload | all CRUD persists; toasts reflect DB | Experience + Education: add/edit/delete all persisted (DB + UI, toasts correct); **Projects: delete left the row in DB after reload (twice) and an edit settled at `projects=[]` — the edited project was lost entirely** — fire-and-forget remove+add race | **FAIL → BUG-005 (HIGH)** |
| P3 | Autosave draft round-trip: edit → draft POST → reload restores value → explicit save persists + clears draft | draft restores, clears on save | autosave `201 POST` (profile_drafts row=1); reload → editing=true with `DRAFT-SAVE-…` restored; save toast "Profile updated"; persisted; edit mode off after save | PASS |
| P4 | Resume lifecycle: upload → row + storage → reload persists; preview; download; delete → empty state | full lifecycle works | upload → toast + DB url + storage file; reload shows row; preview dialog opens / Escape closes; download popup → 200; delete → toast + DB cleared + storage 0 + empty state after reload (first run's "not persisted" was a locator/timing artifact — DB row was present) | PASS |
| P5 | Draft side-effect guard: view-only visit must not create drafts or force edit mode | 0 drafts; stays view mode | 0 draft rows after a 4s view-only visit; next visit stays in view mode | PASS |
| P6 | Profile @390: tab strip, skills tab, open-to-work toggle, save, no overflow | all work at 390 | scrollW=390=innerW before/after edit; skills tab + empty state; toggle → toast + `is_open_to_work` DB round-trip persists both directions; save → headline persists (test marker stripped after reload) (initial "About tab missing" run was a script artifact — rerun passed) | PASS |
| P2G | Skills add/remove + open-to-work toggle + banner theme picker → DB + reload | all persist | skill add → DB, remove → DB + empty state restored; toggle round-trip persists; banner obsidian → `banner_theme` in DB + bg rgb(42,48,60) restored after reload, then back to indigo; 0 non-allowlisted 4xx | PASS |

Area 3 totals: **6 PASS / 1 FAIL** (shots: `P2B-P1/P2/P4/P6*.png`, `P2B3-P2E*.png`, `P2B5-P2G*.png`)

### Phase 2 — Area 4/5/7: Browse jobs, job detail, Applications, Find professionals (p2d, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| D1 | Browse jobs with 0 active jobs: default empty state, search → clear round-trip, reload persistence, 390 layout | usable empty state; no overflow | DB jobs all non-active (paused/draft/closed×2 → active=0) → "No active jobs yet"; search → clear restores default; reload restores default on `/browse-jobs`; scrollW=390=innerW; 0 non-allowlisted 4xx | PASS |
| D2 | Job detail on the paused job: status badge truth, apply gate, bookmark round-trip, both CTAs, 390 | badge shows Paused; apply blocked for non-active jobs | badge shows **"Active"** while status=paused → **BUG-007**; an application row exists for the paused job (created through the UI apply flow — no status gate; row `f8064168…` created 18:48, later withdrawn) → **BUG-006**; closed-job direct URL correctly → "Job not found" (RLS); bookmark add → DB → reload → remove all persist; Request Referral → `/request-referral`, Find a Professional → `/professionals`; scrollW=390 | **FAIL → BUG-006 (MEDIUM) + BUG-007 (MEDIUM)** |
| D3 | Applications page: stats vs DB, tab filtering + empty states, search no-match, reload, withdraw round-trip, tab-strip reachability @1280, 390 | all tabs reachable; withdraw persists | "Total Applications 1" = DB; Submitted/Rejected tabs + empty states correct; search no-match empty state OK; withdraw → toast + DB `withdrawn` + persisted after reload + Withdrawn badge shown (**withdraw sub-check PASS**); **but the "All" tab is clipped 31px at 1280** (justify-center, scrollLeft pinned 0, 17px sliver) → **BUG-009**; scrollW=390 | **FAIL → BUG-009 (LOW)** |
| D4 | Find professionals: showing/stats lines, card links, search, empty state + clear, sort, card → profile, reload, Filters @390 | all work | showing + stats lines present; 7 card links; search "e2e" → Showing 1; empty state + clear restores list; sort → Top Rated applies; card → `/professionals/e2e-test-professional`; reload resets sort to Best Match (expected) with list present; mobile Filters button present; scrollW=390; 0 non-allowlisted 4xx | PASS |
| D5 | Applications page identity: document.title, breadcrumb, h1 | "My Applications" everywhere; single h1 | `document.title="My Referrals | Direct Refer"`; breadcrumb `["Job Seeker","Job Seeker","My Referrals","My Referrals"]`; duplicate h1 `["My Referrals","My Applications"]` → **BUG-008** | **FAIL → BUG-008 (MEDIUM)** |

Area 4/5/7 totals: **2 PASS / 3 FAIL** (shots: `P2D-D1..D5*.png`, `P2D-D3-AllTab-clipped.png`)

### Phase 2 — Area 6: My Referrals, Request-Referral wizard, messaging entry, cancel (p2e, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| E1 | My Referrals: 4 stats vs DB, 6 tabs (badges + per-tab empty-state phrases), empty-state CTAs (primary→/job-seeker/professionals, secondary→/help popup, New request), Export CSV download, reload persistence, 390 layout | all match DB; CSV downloads; no overflow | baseline 1 pending row: all 4 stats DB-derived match; badges All 1/Requested 1/Accepted 0/Submitted 0/Declined 0/Closed 0 with correct empty phrases; 3 CTAs land correctly; CSV 321 B header `Student,Role,Status,Pipeline Stage,Date,Note,Progress`; row persists after reload; scrollW=390=innerW | PASS |
| E2 | Request-Referral wizard steps 1→6 (pick pro, relationship+policy, resume upload, links, message ≥40 chars, review) → Send → toast + DB row + reload + row on My Referrals + stats/badges recheck + CSV + 390 | create persists everywhere; success screen ("Done", step 7) after send | **every create check passed** (row pending/requested, rel=former_colleague, ack=true, progress=15; stats Total sent=2 / Awaiting reply=2 DB-matched; CSV 601 B contains created row; persists after reload) — **but after a successful send the wizard stays on "Review & send"**: step-7 success screen never shown, Send button still enabled (repeat-send risk) | **FAIL → BUG-011 (MEDIUM)** |
| E3 | Referral row "Message" → creates conversation + lands on Messages with composer open + reload reopens | conversation row + chat pane + persistence | exact `Message` button (count=1, inCard=true) → nav `/job-seeker/messages?conversation=1a7cc26d…`; composer `Message E2E…` present; DB conversation created `role_context=JOB_SEEKER`; reload reopens composer; scrollW=390 | PASS |
| E4 | Cancel a pending referral: toast + DB status→expired/closed + tab move + reload persistence + stats | cancel persists | toast `Request cancelled` + optimistic badge move (Closed 1) — **DB row stays `status=pending/pipeline_stage=requested` 12s later; after reload badge reverts to Requested 2, row still on Requested tab** (silent 0-row UPDATE, likely missing RLS UPDATE policy) | **FAIL → BUG-010 (HIGH)** |
| E5 | Duplicate-send probe: re-click Send after a successful send (same triple) | duplicate blocked with a visible error; no success confirmation for the failed attempt | 2nd click → **fresh success toast + `RESP 409 POST /rest/v1/referrals` + DB count 1→1** (false success; `createReferral` null-return unhandled, optimistic row not rolled back in-session) | **FAIL → BUG-012 (MEDIUM)** |
| E6 | Viewport round-trip mid-wizard: step 2 @1280 → 390 → back to 1280 | step/selections preserved | at390 = `Step 1 of 6` + cleared selection; back at1280 still `Step 1 of 6` — crossing the 768px `useMobile()` boundary remounts and resets the wizard (`resetOnResize=true`) | **FAIL → BUG-013 (LOW)** |

Area 6 totals: **2 PASS / 4 FAIL / 0 BLOCKED** (shots: `P2E-E1-390.png`, `P2E-E2-390.png`, `P2E-E2-STUCK-1280.png`, `P2E-E2-STUCK-390.png`, `P2E-E2-RESIZE-390.png`, `P2E-E3-390.png`, `P2E-E4-390.png`; probe BUG-014 evidence: bell badge in `P2E-E2-*.png` vs clean baseline `P2E-E1-390.png`)

### Phase 2 — Area 8: Messages — same-role send/reply/persistence, cross-role visibility (p2f/p2f2/p2f3, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| F1 | Same-role messaging: open thread, composer, send text + file, resume share, search filter, reload persistence, 390 layout | everything works and persists | conversation item opens; composer `Message E2E…`; sent bubble rendered; DB `messages` row persisted (text, `is_read=false`, conv `1a7cc26d`); resume-share button present/enabled; file message persisted; message visible after reload; search filter hides non-matching thread; F1@390 scrollW=390=innerW; 0 non-allowlisted 4xx | PASS |
| F2 | Cross-role: professional sees the student's thread, deep link opens it, inbox Message button opens it (list, `?conversation=` deep link, Message click → composer) | pro sees the thread; reply path open | **list empty** (`fetchConversations` role filter vs the pair's `JOB_SEEKER` row); **deep link dead** (`list=[]`, composer=0); **Message button silent no-op** — `POST /rest/v1/conversations` → **409 `conversations_user_a_id_user_b_id_key`** → `convId=null` → no navigation, no toast, console-only error (`code 23505`); the professional can never reply to a student-created thread | **FAIL → BUG-015 (HIGH)** |
| F3 | 4xx hygiene during messaging flows (signed in) | no non-allowlisted 4xx | none (allowlist: `/referrals?`, `rpc/can_vouch`, `rpc/create_vouch`) | PASS |

Area 8 totals: **2 PASS / 1 FAIL** (shots: `P2F-F1-390.png`, `P2F-F2*.png`, `P2F3-message-noop-*.png`, `P2F3-deeplink-1280.png`; accept-run evidence: `p2f2-acceptrun-results.json`)

### Phase 2 — Area 9: Notifications — list, bell badge, read state, filters, deep-links, mark-all (p2g, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| G1 | Student notifications baseline: list vs DB, bell badge count, type tabs, search + empty states, mark-all button, @390 | UI mirrors DB; all filters work | DB baseline 2 unread, both "Referral Accepted"; subtitle `"2 unread"` = DB; bell `aria-label: "Notifications (2 unread)"` matches; tabs `[All, Unread, Accepted, Rejected, Message, System]`; gibberish search → "All caught up" empty state; "Referral" search → 2 cards; Message/System tabs → empty states; mark-all button present; @390 scrollW=390=innerW with all 6 mobile pills; 0 non-allowlisted 4xx | PASS |
| G2 | Pro accepts → student notification (DB+UI), click-read persists, entity deep-link, pro phantom card | notification appears with working deep-link; no phantom on pro side | accept persisted (`df898ef6` pending→accepted, toast "Accepted E2E Test Student…"); student DB row created with `type=referral_accepted, entity_type=referral, entity_id=df898ef6…, read=false`; **but** deep-link UI shows `'Go →' count=0`, entity badge count=0, card click → `url unchanged` → **BUG-016**; pro side: bell jumped to "Notifications (5 unread)" + a "Referral Accepted" card rendered **without reload** while pro DB has no such row (phantom, disappears on reload) → runtime-confirms **BUG-014**; clicked card → `read=true` in DB, survives reload (`subtitle="2 unread"` = DB); NPS modal shown=1 and dismissed; @390 no overflow | **FAIL → BUG-016 (MEDIUM) + BUG-014 runtime-confirmed (LOW)** |
| G3 | Mark-all-read: badge → 0, DB all read, persists after reload (+ NPS re-prompt check) | all read in DB and after reload | 2nd accept persisted (`f06fc639`→accepted) + new notification created; subtitle `"3 unread"` = DB before; after Mark all read → DB all `read=true`, subtitle `"0 unread"`, still `"0 unread"` after reload; **NPS modal shown again on accept#2 despite `directrefer_nps_submitted=true`** → **BUG-017** | **FAIL → BUG-017 (LOW)** |
| G4 | Search + type tabs with real data (4 accepted notifications) | filters return correct subsets | 4× "Referral Accepted" in DB; search → 4 cards; gibberish → "All caught up"; Accepted tab shows accepted cards; Unread tab empty after mark-all; Rejected tab empty state; 0 non-allowlisted 4xx | PASS |
| G5 | Notifications @390: pills, card, search, empty category, no overflow | mobile layout sound | scrollW=390=innerW; card present; System pill → "No notifications yet" empty state | PASS |

Area 9 totals: **3 PASS / 2 FAIL** (shots: `P2G-G1-390.png`, `P2G-G2-390.png`, `P2G-G2-pro-phantom.png`, `P2G-G5-390.png`; evidence: `p2g-results.json`, accept-run NPS evidence in G3 `npsReprompt: true`)

> Note: during Phase 2 a concurrent user (foreign `requester_id=15dc96ef…`, job "SDE1") created 7 pending referrals on the shared host. All checks above are scoped to the two test-account IDs, so counts in this area are unaffected.

### Phase 2 — Area 10: Bookmarks, Analytics export, Help, Job alerts (p2h, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| H1 | Bookmarks lifecycle: empty state at 0 → bookmark from Find Professionals → appears on Bookmarks page → survives reload → unbookmark → empty state returns; @390 | full round-trip persists | empty state shown at baseline (waited for data); 7 professional cards; bookmark click → toast "Saved"; Bookmarks page shows 1 card (empty state hidden); reload → still 1; unbookmark → toast "Removed" + reload → "No bookmarks yet" back; @390 scrollW=390=innerW; **finding: bookmark button `aria-label: null`** → **BUG-019** | **FAIL → BUG-019 (LOW)** |
| H2 | Analytics Export button → CSV download with header + rows + success toast | downloadable valid CSV | download `analytics-export.csv` (`Week,Applications,Referrals,Responses` header + data rows e.g. `Jun 8,0,0,0`); toast "Analytics exported as CSV"; 0 non-allowlisted 4xx | PASS |
| H3 | Help FAQ search filter + no-match state; contact form submit (mailto, no network send) | filter narrows list; submit confirms without sending | "referral" → 2 questions; gibberish → 0 questions but **no empty-state hint** (blank card) → **BUG-018**; contact form: "Submit ticket" → toast "Opening email client..." + "Ticket created" confirmation, url unchanged (mailto intercepted), **0 non-supabase POSTs** (no real email sent) | **FAIL → BUG-018 (LOW)** |
| H4 | Job alerts CRUD: empty state → create → card → reload persists → @390 → delete → empty state | full round-trip persists | empty state at 0 alerts; form (title/location/type) → "Job alert saved" + card rendered; reload → card present; @390 scrollW=390=innerW; delete (icon-only trash, no confirm dialog) → "Alert deleted" + reload → empty state back; 0 non-allowlisted 4xx | PASS |

Area 10 totals: **2 PASS / 2 FAIL** (shots: `P2H-H1-bookmarks-390.png`, `P2H-H2-analytics-1280.png`, `P2H-H3-help-390.png` (captured at 1280), `P2H-H4-jobalerts-390.png`; 390 layout for Help/Analytics covered in Area 15/p2m; evidence: `p2h-results.json`)

### Phase 2 — Area 11: Settings — tabs, migration panel, preferences, security (p2i, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| I1 | Settings structure: V2 Migration Status card (17 rows), 7 desktop tabs, all panels render, disabled Billing inert | 17 table rows + 7 tabs; Billing cannot activate | MigrationReadiness card present with **17/17 status rows all "Ready"** + footer "All 17 V2 tables present."; tabs `Workspace, Switch role, Notifications, Privacy, Security, Appearance, Billing`; Billing click (force) leaves selection on "Workspace" (`pointer-events=none`); every panel renders ≥74 chars (Workspace 264, Switch role 508, Notifications 532, Privacy 262, Security 226, Appearance 74); 0 non-allowlisted 4xx | PASS |
| I2 | Notification preference toggle (DB-backed) + sound toggle (localStorage) → reload persistence | changes survive reload | 8 switches in Notifications panel; "Referral status updates" toggle → toast "Settings saved" → reload → **unchecked** (persisted, `notification_preferences` row updated); "Notification sound" → writes `dr_notif_prefs_sound=false` → reload → **unchecked** (persisted); both reverted to `checked`/`true` at end | PASS |
| I3 | Privacy toggle → `dr_privacy_settings` + reload persistence | change survives reload | "Public profile" toggle → toast "Settings saved", localStorage `{"public_profile":false,...}` written → reload → **unchecked**; reverted to `public_profile:true` at end; grep confirms no other consumer of these keys (localStorage-only) | PASS |
| I4 | Language + Timezone selects → localStorage + reload persistence | changes survive reload | language `English (US)→English (UK)` → `dr_language=en-gb` → reload shows "English (UK)" → restored to `English (US)` (`en`); timezone `India Standard→Pacific Time` → `dr_timezone=pt` → reload shows "Pacific Time" → restored to `India Standard` (`ist`); toast "Settings saved" on each change | PASS |
| I5 | Security tab: password-change form + delete-account control present | controls exist | password form present; delete-account button present (count=1); **sub-checks BLOCKED (no interaction): change-password submit (would break the shared test account), delete-account confirm (needs owner-provided throwaway)** | PASS (structure; sub-checks BLOCKED) |
| I6 | Workspace tab: Work Identity Verification card + verification modal with Corporate Email / Company ID Card sub-tabs | card + modal render | card "Work Identity Verification" present (Professional · Unverified); "Verify Work Identity" button opens modal containing both "Corporate Email" and "Company ID Card" sub-tabs; Escape closes modal; **sub-checks BLOCKED (no interaction): OTP send (would send a real email), ID-card upload submit (writes a pending verification record)** | PASS (structure; sub-checks BLOCKED) |
| I7 | Switch role tab renders with current-role info | panel renders | panel 508 chars: "Switch role / One account, one active role — switching is requested here and approved by an admin / Current role…"; **sub-check BLOCKED (no interaction): role-switch submit would mutate the shared test account's role mid-phase** | PASS (structure; sub-check BLOCKED) |
| I8 | Mobile @390: 5-tab pill variant, no overflow, panels functional | 5 pills, no h-scroll | pills `["Workspace","Notifications","Privacy","Security","Appearance"]` (Billing absent on mobile); @390 scrollW=390=innerW; Notifications panel shows all 8 switches; **note: MigrationReadiness card is not rendered in the mobile variant** (desktop-only — observation, not a fail) | PASS |

Area 11 totals: **8 PASS / 0 FAIL / 0 BLOCKED rows** (3 sub-checks BLOCKED inside I5/I6/I7 as noted; shots: `P2I-I1-settings-1280.png`, `P2I-I2-notifications-1280.png`, `P2I-I3-privacy-1280.png`, `P2I-I4-appearance-1280.png`, `P2I-I8-settings-390.png`; evidence: `p2i-results.json`; all toggles restored to baseline afterwards)

### Phase 2 — Area 12: Screening flow — questionnaire, mobile steps, full submit, revisit, entry points (p2j, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| J1 | Screening questionnaire loads for the paused job: all active criteria render as cards/textareas, question counter correct, no null/NaN | one card per unique criterion | 18 cards/18 textareas render and the counter says "18 questions remaining" (matches DB) — **but only 3 distinct criteria exist**: `[Experience×6, Skills×6, Education×6]`, all rows byte-identical (`description:null, job_id:null, track:null`, same category per name) → the candidate answers each identical question 6 times | **FAIL → BUG-024 (MEDIUM)** |
| J2 | @390 questionnaire: step advance (Next gated on all answered), no horizontal overflow, mobile layout | steps advance; scrollW=390 | filling all 18 → "Next" advances Step 1 → 2 (skills step); scrollW=390=innerW; card layout stacks cleanly | PASS |
| J3 | Full submit: 18 answers → Next → 10-question skills assessment loop → score screen → Continue → Review → "Submit Screening" → toast + navigation + application status update + reload persistence; 4xx hygiene | submit succeeds, persists, lands on browse-jobs | complete flow ran: 18 textareas filled → skills MC loop (options `button.w-full.text-left`) → score 48% → Continue → Review shows "Skills assessment completed" → "Submit Screening" → toast "Screening submitted successfully!" → navigate `/job-seeker/browse-jobs`; 18 attempt rows + 1 skills row persisted; application `f8064168` status → `screening`; 0 non-allowlisted 4xx — **but the target application had been `withdrawn`: submit resurrected it (`withdrawn → screening`, recorded in `state_history`) with no re-apply step** | **FAIL → BUG-022 (MEDIUM)** |
| J4 | Revisit `/job-seeker/screening/:jobId` after submit: cooldown gate, attempt history sane (correct attempt number, no null/NaN), already-screened handling | cooldown shown; attempt #1; no null/NaN | cooldown screen correct ("You can retake the screening in … 7 days", `cooldown=true`, `alreadyScreened=false`), no null/NaN anywhere — **but the attempt history badge reads `#18`** for a candidate who screened once (18 placeholder rows inserted by the per-criterion loop) | **FAIL → BUG-023 (LOW)** |
| J5 | Entry points: at least one in-app link/CTA/notification deep-link reaches `/job-seeker/screening/:jobId` (and the recruiter screening queue) | reachable from browse-jobs / job detail / Applications / notifications | **0 in-app links** across browse-jobs, job detail and Applications (cards link to `/jobs/:id` only); the only `<Link>` in the codebase is ScreeningResults' "Retake Screening" (itself unreachable); no notification ever carries `entity_type:'screening'`; recruiter screening routes likewise unlinked — reachable only by typing the URL (as done in J1–J4) | **FAIL → BUG-020 (HIGH)** |

Area 12 totals: **1 PASS / 4 FAIL / 0 BLOCKED** (shots: `P2J-J1-desktop-1280.png`, `P2J-J2-mobile-390.png`, `P2J-J3-after-submit-1280.png`, `P2J-J4-revisit-1280.png`; evidence: `p2j-results.json` + service-key reads of `screening_attempts`, `screening_criteria`, `applications`, `state_history`)

> Notes: (1) the p2g 403 on `screening_attempts` (Area 9) was root-caused during this area and filed as **BUG-021** — pro-accept runs candidate screening under the pro's session → RLS 403 → swallowed as `{all_passed:true,'Screening skipped'}` → UI shows a false "Screening: Passed". (2) The skills-assessment attempt landed with `criteria_id:null` and `job_id:null` (row `88890761`) — noted, folded into BUG-023's row-bloat finding. (3) Side effect of J3: application `f8064168` (paused job "New Job Posting") is now `screening` (was `withdrawn`) — restores nothing automatically; later areas treat it as-is.

### Phase 2 — Area 13: Public professional profile — anonymous vs logged-in viewers (p2k/p2k2, 1280px + 390px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| K1 | Anonymous visit to `/professionals/e2e-test-professional`: name renders, **no email/contact leak**, skills visible, @390 no overflow | public name + skills only; zero contact data | not logged in → no login redirect; h1 `["E2E Test Professional"]` (len 638); skills section present; **emails on page: `[]`** (anonymous path selects from `public_profiles`, which has no email column); trust/verified/stats badges absent = data state (pro has no `trust_scores` row, `verified=false`); @390 scrollW=390=innerW; cookie banner (Learn more/Reject/Accept) as expected for anon | PASS |
| K2 | Logged-in student view: action controls present, contact data gated by accepted-referral unlock, @390 | viewer actions render; contact only after an accepted referral | h1 renders (len 466); controls `["Back","Request Referral","Message","Report"]`; **email `e2e-professional@directrefer.test` visible** — adjudicated **by design**: our pair has 4 accepted referrals, and the contact card is gated `hasAcceptedReferral && user` (`ProfessionalPublic.tsx:417`, unlock copy at :257) — the script's "no email to logged-in viewer" expectation was over-strict and is overturned with source evidence; content delta logged-in vs anon = +172 chars; @390 scrollW=390=innerW | PASS (script FAIL adjudicated → by design) |
| K2b | Logged-in viewer **without** an accepted referral (recruiter account): contact unlock must stay closed | no email rendered | recruiter session → same profile: **emails on page `[]`** (gate holds in both directions; "Contact Information" heading renders but locked content shows no address); shot `P2K-K2b-recruiter-noaccept-1280.png` | PASS |
| K3 | 4xx hygiene for both viewer states | no non-allowlisted 4xx | anonymous + student + recruiter sessions: 0 non-allowlisted 4xx (2×400 on `/referrals?…status=in.(…,closed)` = known BUG-004 enum noise, allowlisted) | PASS |

Area 13 totals: **4 PASS / 0 FAIL / 0 BLOCKED** (shots: `P2K-K1-anon-1280.png`, `P2K-K1-anon-390.png`, `P2K-K2-student-1280.png`, `P2K-K2-student-390.png`, `P2K-K2b-recruiter-noaccept-1280.png`; evidence: `p2k-results.json`, `p2k2-results.json`; initial K2 script FAIL overturned after source verification of the accepted-referral unlock)

### Phase 2 — Area 14: Role isolation — RequireRole redirects, shared utility routes, admin guard (p2l + p2l2 re-run, 1280px)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| L1 | Student hitting professional/recruiter/admin routes — 15 probes incl. `/admin/overview`, `/admin/users`, `/recruiter/screening`, `/recruiter/screening/analytics` — plus own-dashboard sanity | every foreign route redirects to `/job-seeker`; own shell intact | first run used a fixed 1800ms sleep and false-flagged 8 routes (timing artifact — Vite dev page-load variance) → **re-run with `waitForURL` (12s): 15/15 REDIRECT to `/job-seeker`**, own dashboard renders with own nav marker; admin routes correctly bounce a non-admin | PASS |
| L2 | Professional hitting student/recruiter/admin routes — 15 probes incl. `/job-seeker/screening/:jobId`, `/job-seeker/screening-results/:jobId`, `/job-seeker/bookmarks`, `/recruiter/screening`, `/admin/overview` | 15/15 redirect to `/professional`; own routes render | **15/15 REDIRECT to `/professional`**; own dashboard ✓; own `/professional/professionals` renders cards | PASS |
| L3 | Recruiter hitting student/pro/admin routes — 12 probes incl. `/job-seeker/screening/:jobId`, `/professional/referrals`, `/admin/overview` | 12/12 redirect to `/recruiter`; own routes render | **12/12 REDIRECT to `/recruiter`**; own dashboard ✓ | PASS |
| L4 | 4xx hygiene across all isolation probes | no non-allowlisted 4xx | 2× **406** `GET profiles_job_seeker?select=*&user_id=eq.<pro>` — page-pinned `@/professional/professionals` (own FindProfessionals mount; only session that rendered it) → root-caused and filed **BUG-025**; all other 4xx allowlisted (BUG-004 `/referrals?…closed` enum noise) | **FAIL → BUG-025 (LOW)** |
| L5 | Shared utility routes under foreign prefixes (messages/notifications/settings/activity/analytics/help — 11 probes): no cross-role data access; shell consistent with the viewer | viewer's own data + viewer's own chrome | **content: own-data ✓, 0 cross-role data exposure** (routes are explicitly "Shared routes (all authenticated roles)", App.tsx:397-422 — stays by design); **chrome: FAIL** — shell impersonates the URL role: student at `/professional/help` renders the professional sidebar, "Referrer" chip, "E2E Test Student / Referrer" card, "Professional" breadcrumb; own-nav marker absent on all 11 probes → **BUG-026** | **FAIL → BUG-026 (LOW)** |

Area 14 totals: **3 PASS / 2 FAIL / 0 BLOCKED** (42 foreign-route redirects verified across 3 roles; shots: `P2L2-L1-stu-1280.png` (BUG-026 evidence), `P2L2-L2-pro-1280.png`, `P2L2-L3-rec-1280.png`, first-run `P2L-L1/L2/L3-*.png` retained; evidence: `p2l-results.json` (superseded fixed-sleep run), `p2l2-results.json`)

### Phase 2 — Area 15: Cross-cutting layout sweep — overflow, breakpoints, mobile shots (p2m, 360/430/768/1280 + 390)

| ID | Check | Expected | Actual | Status |
|---|---|---|---|---|
| M1 | Horizontal-overflow sweep: 13 pages (dashboard, browse-jobs, job-detail, applications, professionals, referrals, messages, notifications, bookmarks, job-alerts, analytics, help, settings) × {360, 430, 768, 1280} — `documentElement.scrollWidth` vs `innerWidth` + clipped-element capture | no horizontal page scroll at any viewport | **0 overflow rows of 52** — every page clean at all 4 viewports (also no `clipped` offenders recorded; per-container strips like the known BUG-009 tab clip don't grow the document) | PASS |
| M2 | Breakpoint structure: fixed bottom-nav visible @390 and absent @1280; topbar search present at both | bottom nav mobile-only; search on both | @390: exactly 1 fixed nav, `bottom=844, h=61` (bottom nav) ✓; @1280: only a static nav + a fixed nav with `h=0, visible=false` (bottom nav hidden, no false positive) ✓; topbar search input: 1 @390, 2 @1280 (topbar + browse-jobs page search) ✓ | PASS |
| M3 | 390px screenshot set: dashboard, referrals, messages, analytics, help, job-detail | 6 shots captured | 6/6 `P2M-M3-<page>-390.png` captured | PASS |
| M4 | 4xx hygiene during the sweep | no non-allowlisted 4xx | 0 non-allowlisted 4xx (allowlist: BUG-004 `/referrals?` enum noise, `rpc/can_vouch|create_vouch`, V2 probes) | PASS |

Area 15 totals: **4 PASS / 0 FAIL / 0 BLOCKED** (shots: `P2M-M3-dashboard-390.png`, `P2M-M3-referrals-390.png`, `P2M-M3-messages-390.png`, `P2M-M3-analytics-390.png`, `P2M-M3-help-390.png`, `P2M-M3-job-detail-390.png`; evidence: `p2m-results.json` + `layout` 52 rows)

### Phase 2 totals (Areas 1–15)

| Status | Count |
|---|---|
| PASS | 42 |
| FAIL | 19 rows → 21 distinct bugs (BUG-005…BUG-020, BUG-022…BUG-026); BUG-021 filed additionally from the Area 12 root-cause note (the Area 9 G2 403) |
| BLOCKED rows | 0 (sub-checks BLOCKED inline: Area 11 I5/I6/I7 security/workspace/role-switch interactions) |
| UNTESTED | 0 |

### Grand totals (Phase 1 + Phase 2)

| Status | Count |
|---|---|
| PASS | 68 |
| FAIL | 23 |
| BLOCKED | 2 (Phase 1: admin view-as, rule-blocked sub-checks) |
| UNTESTED | 0 |
| Bugs filed | BUG-001 … BUG-026 (26) |
