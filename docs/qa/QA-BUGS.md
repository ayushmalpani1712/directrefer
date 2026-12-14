# QA Bugs — one entry per FAIL

(format: ID | area | steps to reproduce | expected | actual | evidence (console/network/screenshot 390px) | severity | suspected file)

---

## BUG-001 | Public pages (A5) — nested `<a>` hydration error on 6 page types

- **Steps:** open `http://localhost:3000/guides` (also `/success-stories`, `/for/freshers`, `/for/mba-students`, `/for/career-switchers`, `/for/experienced`) at 390px or 1280px → check browser console / DOM.
- **Expected:** no React errors; valid HTML (no anchor inside an anchor).
- **Actual:** console logs `In HTML, <a> cannot be a descendant of <a>. This will cause a hydration error.` and `<a> cannot contain a nested <a>.`; DOM check finds outer `<a href="/">` "DirectRefer" wrapping inner `<a href="/">` "DirectRefer". Reproduces on both viewports (12 page-visits). Other 42 public page-visits are console-clean.
- **Evidence:** p1c-results.json (`consoleErrs`, `facts.nestedAnchors`); screenshots `docs/qa/shots/P1C-390-_guides.png`, `P1C-390-_success_stories.png`, `P1C-390-_for_*.png` (×6 types ×2 viewports = 12 files).
- **Severity:** MEDIUM — invalid markup + React hydration failure on key marketing pages (client re-render/flash risk; SEO/crawler parse risk). No navigation breakage observed.
- **Suspected file:** `src/components/layout.tsx:46` (`Logo` renders raw `<a href="/">`) wrapped by `<Link to="/">` in `src/pages/GuidesPage.tsx:135,169`, `src/pages/SuccessStoriesPage.tsx:116,166`, `src/pages/AudiencePage.tsx:138`.

---

## BUG-002 | Auth (C2b) — brute-force countdown and 15-min lockout never engage

- **Steps:** fresh browser context → `/login` → `e2e-student@directrefer.test` + any wrong password → submit 5 times → then submit the correct password.
- **Expected (per source design):** attempt 1 → "Invalid email or password. 4 attempts remaining."; after 5 → "Too many failed attempts. Account locked for 15 minutes."; correct password rejected while locked.
- **Actual:** all 5 attempts show plain `Invalid email or password` (no countdown, no lock message); `localStorage["dr_login_attempts:e2e-student@directrefer.test"]` = `null` after 5 failures (counter never written); correct password immediately after 5 failures → **logged in** at `/job-seeker/dashboard`. Anti-brute-force control is dead code.
- **Evidence:** p1d2-results.json R4 (5 attempt texts, counter=null, outcome) + p1d C2 (attempt-1 text lacks countdown; POST /auth/v1/token 400 ×5); screenshot `docs/qa/shots/P1D2-BUG002-evidence.png` (390px, plain error with no countdown).
- **Severity:** HIGH — advertised security control (per-email lockout + attempts warning) never activates; users also never see attempts remaining.
- **Suspected file:** `src/context/AuthContext.tsx:30` (`cleanError` rewrites "Invalid login credentials" → "Invalid email or password"), so none of the substrings checked at `src/pages/Login.tsx:208` (`invalid login` / `invalid credentials` / `wrong password`) can match → the error branches at `Login.tsx:215/218` and `setLoginAttempts` never run.
- **Fix status:** **FIXED (uncommitted)** — `Login.tsx:208` now also matches the rewritten `invalid email or password` message, so the countdown/lockout branches engage. Proven by `e2e/tests/login-lockout.spec.ts` (countdown → decrement → 15-min lockout → submit disabled → counter persisted); lint OK, 124/124 unit green.

---

## BUG-003 | Auth (C10) — role picker uses two names for the same role

- **Steps:** `/login` → select the **Professional** role card → observe submit button; submit with a Job Seeker account's credentials → observe the mismatch message.
- **Expected:** one consistent role name across card, button and messages.
- **Actual:** card reads "Professional" while the submit button reads `Sign in as Referrer`, and the error reads "This is a Job Seeker account — it can't open the **Referrer** workspace. Pick Job Seeker below to continue, or create a **Referrer** account." — the picker offers only Job Seeker / Professional / Recruiter cards, so the instruction names a card that doesn't exist.
- **Evidence:** p1d2-results.json R1 steps (`card label=Professional, submit label=Sign in as Referrer`; full error text); screenshots `docs/qa/shots/P1D2-BUG003a-card-label.png`, `P1D2-BUG003b-mismatch-error.png` (390px).
- **Severity:** LOW — functional flow works (mismatch blocked, reselect lands own dashboard); wording inconsistency on the sign-in path.
- **Suspected file:** `src/pages/Login.tsx:78` (`ROLE_CARDS` label "Professional") vs `src/data/constants.ts:15` (`ROLE_META.professional.label = 'Referrer'`) used at `Login.tsx:147` and `Login.tsx:499`.

---

## BUG-004 | Dashboard data (F1) — referrals company-reveal query returns 400 every session

- **Steps:** sign in as any test account → open any dashboard (also reproduces on `/professional/referrals`, `/recruiter/jobs`) → watch network.
- **Expected:** `GET /rest/v1/referrals?select=professional_id,status&requester_id=eq.<uid>&status=in.(accepted,referral_submitted,application_submitted,closed)` → 200 + rows.
- **Actual:** **400** on every signed-in load for all 3 roles: body `{"code":"22P02","details":null,"hint":null,"message":"invalid input value for enum referral_status: \"closed\""}` — the DB enum `referral_status` does not contain the value `closed` that the app queries. The error is swallowed (`if (myRefs)` at db.ts:259), so `companyRevealIds` stays empty and the "hide company" reveal feature silently never works. Any future write of `status='closed'` will fail the same way (write path untested in Phase 1).
- **Evidence:** p1e-results.json + p1e2-results.json `REF400-BODY` entries with full URL, page attribution (`/job-seeker` dashboard context, `/professional/dashboard`, `/professional/referrals`, `/recruiter/dashboard`, `/recruiter/jobs`) and body; no UI error shown (silent) — network evidence only, screenshot not applicable.
- **Severity:** MEDIUM — silent data-fetch failure on every session for every role; feature degradation, no crash.
- **Suspected file:** `src/lib/db.ts:254-259` (`fetchProfessionals` company-reveal follow-up query includes `'closed'`, missing from DB enum `referral_status`).

---

## BUG-005 | Area 3 (P2) — profile project edit/delete silently loses data (unawaited remove+add writes race)

- **Steps:** `/job-seeker/profile` → edit mode → Projects tab → (a) add a project, then **edit** it (change name/desc) → wait → reload; (b) **delete** a project → wait → reload.
- **Expected:** edited project persists with the new values; deleted project stays gone; toasts reflect DB truth.
- **Actual:** toasts always confirm ("Project updated" / "Project removed") but the DB disagrees nondeterministically: **delete direction** — after delete + reload the project is still in `projects` (`project delete in DB: false`, value `[{\"name\":\"QA Harness v2\",…}]`); **edit direction** — the racing writes settle with `projects=\"[]\"` and the edited project is **lost entirely** (`DB after edit settle (both racing writes landed): []`). Experience and Education CRUD in the same file persist correctly in the same run — only Projects is affected. Root cause shape: `handleEditProject` fires `removeStudentProject(oldName)` then `addStudentProject(proj)` as two fire-and-forget writes with no await/serialization/rollback, so completion order (and any stale-state array each write computes) decides the final row.
- **Evidence:** p2b2-results.json P2 steps (`project edit in DB: true` → `project delete in DB: false projects=[…]`), p2b3-results.json P2E (`DB after edit settle (both racing writes landed): []`, `edit-race anomaly (duplicate/lost/stale entry): true`) + P2F cleanup; screenshots `docs/qa/shots/P2B-P2-390.png`, `P2B3-P2E-editrace.png`.
- **Severity:** HIGH — silent user-data loss / delete no-op behind success toasts; reproduces on the happy path with no special timing.
- **Suspected file:** `src/pages/StudentProfile.tsx:236-245` (`handleEditProject` = `removeStudentProject(oldName); addStudentProject(proj)` — no await, no rollback; `handleDeleteProject` same fire-and-forget pattern).
- **Fix status:** **FIXED (uncommitted)** — `AppContext` serializes all project-column writes through `queueProjectWrite()` (new `replaceStudentProject` is a single atomic update); `StudentProfile.handleEditProject` now awaits it, so add/edit/delete can no longer race and drop rows. Proven by `e2e/tests/profile-projects.spec.ts` (add → edit → delete persist exactly); lint OK, 124/124 unit green.

---

## BUG-006 | Area 4/5/7 (D2) — apply flow does not gate on job status (application created on a paused job)

- **Steps:** as student open `/jobs/48e21b05-b898-4d30-a85e-0d65a27d6927` ("New Job Posting", `status=paused`, visible to students by RLS) → use the apply CTA (or observe the already-applied state) → check the `applications` table.
- **Expected:** a non-active job (paused/closed/draft) should not accept new applications — CTA disabled/hidden or blocked with a clear message.
- **Actual:** no status gate anywhere in the flow: an **application row was created for the paused job via the UI** (`applications.id=f8064168-5ff4-4329-9284-6023e2162f89`, `job_id=48e21b05…` paused, created 2026-12-12T18:48, later withdrawn during the D3 withdraw sub-check → now `status=withdrawn`), and the job page then renders the normal apply CTA / "Application Submitted" state with no indication the job is not live.
- **Evidence:** p2d-results.json D2 steps (`testing job "New Job Posting" status=paused`, `an application row exists for non-active job "New Job Posting" (status=paused) — apply flow does not gate on job status`, `already-applied state rendered`); DB row `f8064168…` (service-key read); screenshot `docs/qa/shots/P2D-D2-390.png`.
- **Severity:** MEDIUM — users apply to jobs that are not hiring (paused/closed reachable by direct URL); pollutes application/pipeline stats; no crash or data loss.
- **Suspected file:** `src/pages/JobDetail.tsx` (apply CTA + application submit path — no `job.status === 'active'` condition).

---

## BUG-007 | Area 4/5/7 (D2) — job detail header badge hardcodes "Active" regardless of job status

- **Steps:** open `/jobs/48e21b05-b898-4d30-a85e-0d65a27d6927` (`status=paused`) → look at the status badge in the job header.
- **Expected:** badge shows the job's real status (Paused / Closed / Draft / Active).
- **Actual:** the header badge reads **"Active"** while the job is `paused` — the badge is rendered unconditionally with no status condition (`status badges shown: [\"Active\"] (actual status=paused)`), so any non-active job a viewer can reach shows a false "live" indicator (combined with BUG-006, users believe a paused job is accepting applications).
- **Evidence:** p2d-results.json D2 steps; screenshots `docs/qa/shots/P2D-D2.png` (1280) + `P2D-D2-390.png` (390).
- **Severity:** MEDIUM — false status information on the primary job page; misleading but no functional breakage.
- **Suspected file:** `src/pages/JobDetail.tsx:444` (`<Badge …>Active</Badge>` rendered without checking `job.status`).

---

## BUG-008 | Area 4/5/7 (D5) — Applications page is labeled "My Referrals" in title, breadcrumb and a duplicate h1

- **Steps:** navigate to `/job-seeker/applications` → inspect `document.title`, the breadcrumb, and the page's h1 elements.
- **Expected:** page identified as "My Applications" everywhere (tab title, breadcrumb, single h1).
- **Actual:** three mislabels at once: `document.title="My Referrals | Direct Refer"`; breadcrumb = `["Job Seeker","Job Seeker","My Referrals","My Referrals"]` (wrong label **and** duplicated segments); the layout renders a **duplicate h1 "My Referrals"** above the real page h1 "My Applications" — two h1s, one of them wrong.
- **Evidence:** p2d-results.json D5 steps (`document.title=…`, `breadcrumb=[…]`, `main h1s=["My Referrals","My Applications"]`); screenshots `docs/qa/shots/P2D-D5.png` + `P2D-D5-390.png`.
- **Severity:** MEDIUM — wrong page identity in the browser tab and breadcrumb, confusable with the real My Referrals page; duplicate/wrong h1 hurts a11y and SEO.
- **Suspected file:** `src/components/HeadManager.tsx:6` (`PAGE_META` maps `/job-seeker/applications` → "My Referrals") + `src/components/layout.tsx:360` (`CRUMB_LABELS.applications` wrong label and breadcrumb duplication).

---

## BUG-009 | Area 4/5/7 (D3) — desktop tab strip clips its first tab at 1280px (justify-center + overflow-x-auto)

- **Steps:** `/job-seeker/applications` at 1280px with the full tab strip (All/Submitted/Rejected/Withdrawn…) → switch to the last tab and try to click back to **All** (or hit-test the left edge of the strip).
- **Expected:** all tabs visible and clickable at 1280px desktop.
- **Actual:** the TabsList uses shadcn's default `justify-center` inside `overflow-x-auto`; tab content 722px > client width 688px, so the **leftmost tab ("All") is clipped 31px** and `scrollLeft` is pinned at its minimum 0 — `scrollIntoView` cannot recover it, center hit-testing lands on `MAIN`, and only a **17px sliver** stays clickable (`diag={clippedLeft:31, sliverW:17, scrollLeft:0, justify:"center", hitCenter:"MAIN"}`). MyReferrals' tabs use `h-auto flex-wrap` and are unaffected.
- **Evidence:** p2d-results.json D3 steps (`tab-strip clipping defect…`, `after-Rejected: All-tab clip diag={…}`); screenshot `docs/qa/shots/P2D-D3-AllTab-clipped.png`.
- **Severity:** LOW — first tab effectively unreachable by mouse at 1280px when the strip overflows (other tabs and keyboard remain usable); layout-width dependent.
- **Suspected file:** `src/pages/Applications.tsx:311` (`TabsList` keeps `overflow-x-auto` while the shared `tabs.tsx` list uses `justify-center` — centering makes overflow clip the start edge unrecoverably).

---

## BUG-010 | Area 6 (E4) — "Cancel" on a referral request does not persist (silent 0-row UPDATE)

- **Steps:** sign in as `e2e-student@directrefer.test` → `/job-seeker/referrals` → on a row in **Requested** state click **Cancel** → observe toast + tab badges → reload the page (or re-query the DB).
- **Expected:** toast + DB row moves to cancelled state (`status=expired`/`pipeline_stage=closed`, rendered under the Declined/Closed tab) and stays that way after reload.
- **Actual:** toast `Request cancelled` shows and the badge optimistically moves the row (Requested 2 → Closed 1) — but the DB row stays `status=pending / pipeline_stage=requested` (polled 12 s, no PATCH applied; the app's `cancelReferral` UPDATE resolves without error but affects 0 rows — consistent with a missing RLS `UPDATE` policy for the requester, which PostgREST reports as a silent 0-row success). After reload the badge reverts to **Requested 2** and the row is still on the Requested tab — the user's cancel silently never happened; the referral remains active and the professional still sees the pending request.
- **Evidence:** p2e-results.json E4 steps (`cancel toast: "Request cancelled"`, optimistic `["All 2","Requested 1",…,"Closed 1"]`, `DB after cancel: status=pending stage=requested … persisted=false`, `tab badges after reload: ["All 2","Requested 2",…]`, `cancelled row still on Requested tab after reload: true`); network: no PATCH to `/rest/v1/referrals` recorded for the cancel; screenshot `docs/qa/shots/P2E-E4-390.png` (390px).
- **Severity:** HIGH — destructive-looking action silently no-ops; user believes a request was withdrawn when it is still live (also inflates the other party's pending inbox; no way to truly cancel from UI).
- **Suspected file:** `src/context/AppContext.tsx:1420` (`cancelReferral` optimistic update + `db.ts:563` (`cancelReferral` → `UPDATE referrals SET status='expired', pipeline_stage='closed' …` with no error/0-rows check) — check RLS policies on `referrals` for the requester role.
- **Fix status:** **CLIENT FIXED / DB POLICY PENDING (uncommitted)** — client half: `db.ts cancelReferral` now `.select('id')`s and treats 0 rows as failure; `AppContext.cancelReferral` returns `Promise<boolean>`, awaits, rolls back + error toast on false; `MyReferrals.tsx:235` toasts success only on `true` (root cause proven: student JWT PATCH → `200 []`). DB half: `database/61-referral-requester-cancel.sql` (requester-cancel RLS policy, idempotent) — **still not applied** (probe reports `POLICY NOT ACTIVE`); `e2e/tests/referral-cancel.spec.ts` stays red until it runs.

---

## BUG-011 | Area 6 (E2) — Referral wizard never advances to the success screen; Send stays active (repeat-send risk)

- **Steps:** `/job-seeker/request-referral` → complete steps 1–6 (professional, relationship + policy ack, resume, links, message, review) → click **Send referral request** → observe.
- **Expected:** after the success toast the wizard advances to step 7 — the "Referral request sent" screen with **Track my referrals** CTA (STEPS has 7 entries; footer renders `Step {step} of 6`).
- **Actual:** the insert succeeds (DB row created with `status=pending`, `progress=15`, correct relationship/ack) and the toast shows — but the wizard **stays on "Review & send"**: `submit()` calls `setStep(6)` instead of `setStep(7)`, so the step-7 success screen (`RequestReferral.tsx:992-1040`) is dead code, the footer still reads `Step 6 of 6`, and the **Send button remains enabled** — a user who thinks the click failed can send again (duplicate path → 409 handled as a false success, see BUG-012 evidence run). No navigation, no CTA to the created referral.
- **Evidence:** p2e-results.json E2 steps (`post-send: step7 success screen shown=false; still on Review=true; send button disabled=false; h2s=["Review & send",…]`) + e2probe2-results.json (`stuck.successScreen=false`, `sendBtn.disabled=false`); screenshots `docs/qa/shots/P2E-E2-STUCK-1280.png` (stuck Review & send with active Send after successful send) and `P2E-E2-STUCK-390.png` (390px, post-send state shows no success screen).
- **Severity:** MEDIUM — happy-path UX break (no confirmation screen/CTA) + enabled repeat-send invites duplicate requests and false-success confusion; core create/persist itself works.
- **Suspected file:** `src/pages/RequestReferral.tsx:194` (`setStep(6)` inside `submit()` should be `setStep(7)`); success screen block at `992-1040`.

---

## BUG-012 | Area 6 (E5 probe) — duplicate Send shows a fresh success toast on a 409 (false success, no rollback, no error)

- **Steps:** complete the wizard with target role X → click **Send referral request** (succeeds, row created) → since BUG-011 leaves the Send button active, click **Send referral request again** immediately (same professional + same target role → violates `idx_no_duplicate_referral`).
- **Expected:** second attempt fails visibly — error toast (duplicate), no success confirmation, no phantom row.
- **Actual:** the second click fires the full happy path again: `submit()` calls the **non-awaited** `addRequest(...)` then unconditionally `toast.success('Referral request sent to …')` — the insert returns **409** (`idx_no_duplicate_referral`), `createReferral` swallows it and returns `null`, and `addRequest`'s `if (newRequest)` branch simply skips (the rollback/error `toast.error` exists only in `.catch`, which never runs for a null return). Observed: **fresh success toast + `RESP 409 POST /rest/v1/referrals` + DB row count unchanged (1 → 1)**; the optimistic row added for the failed attempt is never rolled back in-session (only a full page reload clears it, because `page.goto`/reload re-fetches `requests`).
- **Evidence:** e2probe2-results.json (`send#2 fresh toast: "Referral request sent to E2E Test Professional for QA Role …" (×2 stacked)`, `net=["RESP 201 POST …","RESP 409 POST …"]`, `DB count before=1 after=1`, `FALSE-SUCCESS EVIDENCE=true`); code: `RequestReferral.tsx:178-195`, `AppContext.tsx:1160-1221`, `db.ts:486` (`if (error || !data) return null`); screenshot `docs/qa/shots/P2E-E2-STUCK-1280.png` (success toast visible after the duplicate attempt state).
- **Severity:** MEDIUM — the UI confirms an action that did not happen (no row created, no error surfaced); paired with BUG-011's active Send button this is the likely real-user path to double-submit confusion.
- **Suspected file:** `src/pages/RequestReferral.tsx:195` (toast before/outside any insert result check) + `src/context/AppContext.tsx:1173-1221` (`createReferral` null-return not handled; rollback only on throw).

---

## BUG-013 | Area 6 (E6 probe) — wizard resets to step 1 when the viewport crosses the 768px breakpoint

- **Steps:** at 1280px open `/job-seeker/request-referral` → advance to step 2 and select a relationship → resize the window to 390px (or rotate a phone landscape→portrait) → resize back to 1280px.
- **Expected:** the wizard keeps its current step and selections (state survives a layout change).
- **Actual:** at 390px the footer reads **"Step 1 of 6"** with the "Select a professional" screen and cleared selection (`relSelected=false`); resizing back to 1280px it is **still "Step 1 of 6"** — crossing the `useMobile()` (768px) boundary remounts the wizard tree and discards the step position and in-view selections (no draft restore applied in-session). The same reset was seen in the post-send 390px screenshot (`P2E-E2-STUCK-390.png`: after a successful send the 390px view shows "Step 1 of 6").
- **Evidence:** e2probe2-results.json (`wizard round-trip at step2: at1280="Step 2 of 6" → at390={"footer":"Step 1 of 6",…}`, `round-trip back to 1280: "Step 1 of 6"`, `resetOnResize=true`); screenshots `docs/qa/shots/P2E-E2-RESIZE-390.png` (390px after crossing from step 2), `P2E-E2-STUCK-390.png`.
- **Severity:** LOW — progress loss on an edge trigger (window resize / phone rotation mid-wizard); entries must be redone; no data corruption (a "Draft saved" indicator exists, but it did not restore the step/selections on remount).
- **Suspected file:** `src/pages/RequestReferral.tsx` — desktop/mobile trees swapped on `useMobile()` (`src/hooks/use-mobile`) with `step`/`draft` state not lifted or persisted across the swap.

---

## BUG-014 | Area 6 (G2 lead) — the acting user gets the recipient's notification pushed into their own list (phantom badge/card until reload)

- **Steps:** sign in as `e2e-student@directrefer.test` → complete a referral request send (or, as professional, Accept/Submit/Close a referral) → look at the bell badge / `/job-seeker/notifications` **without reloading** → then reload and look again.
- **Expected:** the bell badge and notifications list only ever contain the signed-in user's own notifications (DB `notifications.user_id = me`).
- **Actual:** every `notifyUser(...)` call creates the row **for the other user** (`p_user_id = recipient`) but then unconditionally `setNotifications(prev => [notif, ...prev])` into the **current** session's list. Observed: student bell badge shows **1** right after the student's own send while `GET /notifications?user_id=eq.<student>` returns **[]** (bell is clean at baseline before the send); the same pattern exists at all four call sites (new-request → pro's notification shown to the student; accept → student's notification shown to the pro; submit → requester's shown to the submitter; application status → professional's shown to the student). The phantom disappears on the next full reload (list re-fetched from DB).
- **Evidence:** screenshots `docs/qa/shots/P2E-E2-STUCK-390.png` + `P2E-E2-RESIZE-390.png` (bell badge "1" mid-session) vs `P2E-E1-390.png` (bell clean at baseline, pre-send); `notifications?user_id=eq.1f8eb347…` = `[]` (service-key query during the same window); code `AppContext.tsx:1187-1211, 1265-1289, 1392-1411, 1461-1480` (push after rpc regardless of recipient) vs `db.ts:961-981` (page list re-fetched from DB).
- **Severity:** LOW — misleading unread badge and a wrong "own" notification card until reload; no persistence damage (DB rows are correctly owned).
- **Suspected file:** `src/context/AppContext.tsx:1201-1210` (and the three sibling `.then(({ id: notifId }) => setNotifications(...))` blocks) — should push only when `userId === user.id`.

---

## BUG-015 | Area 8 (F2) — cross-role messaging broken: the professional can never see or open a student's thread (role_context vs pair-only unique constraint; Message button fails silently)

- **Steps:** (1) as student create a thread with the professional (My Referrals → Message — works; row lands with `role_context=JOB_SEEKER`); (2) sign in as `e2e-professional@directrefer.test` → `/professional/messages` (and try the deep link `/professional/messages?conversation=<pair id>`); (3) go to `/professional/referrals` → accepted row → click **Message**.
- **Expected:** the professional sees the shared conversation, the deep link opens it, and clicking Message opens the thread so they can reply.
- **Actual:** three-layer failure, all silent:
  1. **List empty** — `fetchConversations` filters `role_context = PROFESSIONAL`, but the pair's only row is `JOB_SEEKER` (created by the student) → the pro's Messages list shows nothing;
  2. **Deep link dead** — `/professional/messages?conversation=<pair id>` → `list=[]`, composer count=0 (the row is not in the role-filtered list, so selection fails);
  3. **Message button = silent no-op** — `findOrCreateConversation` SELECTs `role_context=PROFESSIONAL` (none) → INSERT → **409** `duplicate key value violates unique constraint "conversations_user_a_id_user_b_id_key"` (the DB constraint is pair-only, while the app assumes pair×role rows) → the role-filtered retry-lookup finds nothing → returns `null` → ReferralInbox's `if (convId) navigate(...)` does nothing: **no navigation, no toast** (toasts `""`), only a console error. The student's direction keeps working (their JOB_SEeker row exists), so messaging is one-way: the professional can never reply to a student thread created by the student (and the mirror case blocks students from pro-created threads).
- **Evidence:** p2f-results.json F2 (`fetchConversations filters by the viewing user's role… professional's Messages list is empty`) + shot `docs/qa/shots/P2F-F2-pro-empty-list.png`; p2f2-results.json (`after Message click: url=/professional/referrals`, `pro composer present=0`, `RESP 409 POST /rest/v1/conversations`); p2f3-results.json (`SILENT NO-OP EVIDENCE=true`, `toasts after click: ""`, console `Failed to create conversation: {code: 23505, … "conversations_user_a_id_user_b_id_key"}`, deep-link `list=[]; composer=0`); screenshots `docs/qa/shots/P2F3-message-noop-1280.png`, `P2F3-message-noop-390.png`, `P2F3-deeplink-1280.png`.
- **Severity:** HIGH — core cross-role communication is dead for one side of every pair, and it fails with zero user feedback (button appears broken; no error, no retry path in UI).
- **Suspected file:** `src/lib/db.ts:762-795` (`findOrCreateConversation` filters and inserts by `role_context` while the table has `unique(user_a_id, user_b_id)` — schema/app mismatch) + `src/lib/db.ts:664-671` (`fetchConversations` role filter) + `src/pages/ReferralInbox.tsx:412, 575, 580` (`if (convId) navigate(...)` — null result unhandled, nothing surfaced to the user).
- **Fix status:** **FIXED (uncommitted)** — `fetchConversations(userId)` and both `findOrCreateConversation` lookups are now pair-only (role filter dropped from SELECT/lookup; `role_context` still written on insert; 4 `AppContext` call sites updated). Proven by `e2e/tests/cross-role-messaging.spec.ts`: both filed directions render the thread, ReferralInbox Message navigates, replies round-trip, zero pair-key 409s; lint OK, 124/124 unit green.

---

## BUG-016 | Area 9 (G2) — notification cards never navigate: entity deep-links are dead (UI drops `entity_type`/`entity_id`)

- **Steps:** as student, receive a notification that has an entity (e.g. a professional accepts your referral → DB row with `entity_type=referral`, `entity_id=<referral id>`) → open `/job-seeker/notifications` (or the bell dropdown) → look for the "Go →" affordance / entity badge → click the card.
- **Expected:** the card renders a deep-link ("Go →" / entity badge) and clicking it navigates to the referenced referral/entity; at minimum the click does *something* useful.
- **Actual:** the DB rows **do** store the linkage (`entity_type=referral`, `entity_id=df898ef6-…` verified via service-key read after the G2 accept) but the UI never shows it: `'Go →' count=0; entity badge ('referral') count=0`, and clicking the card leaves `url unchanged=true` (`/job-seeker/notifications → /job-seeker/notifications`). Root cause: `fetchNotifications` maps `entity_type`/`entity_id` to `null` for every row, so the card's conditional deep-link block never renders — every notification type is a dead end.
- **Evidence:** p2g-results.json G2 steps (`student notif in DB: true type=referral_accepted … entity_type=referral entity_id=df898ef6…`, `deep-link UI: 'Go →' count=0; entity badge ('referral') count=0 — DB stores entity_type=referral but fetchNotifications hardcodes null (db.ts:979-980)`, `after card click: url unchanged=true`); read-state itself works (`clicked notification read=true in DB: true`).
- **Severity:** MEDIUM — the entire notification deep-link capability is non-functional for all notification types; users must navigate manually (list/read/filter/search all still work).
- **Suspected file:** `src/lib/db.ts:979-980` (`fetchNotifications` hardcodes `entity_type: null, entity_id: null` instead of selecting the stored columns).

---

## BUG-017 | Area 9 (G3) — NPS survey modal re-prompts on every accept (skip flag written but never read)

- **Steps:** as professional, accept a referral → modal "NPS Survey" appears → click "Skip for now" (writes `localStorage.directrefer_nps_submitted`) → accept **another** referral.
- **Expected:** once skipped/submitted, the NPS prompt does not appear again (the localStorage flag gates it).
- **Actual:** the second accept shows the modal again — `NPS survey modal after accept#2 (skipped in G2, directrefer_nps_submitted=true): shown=1 → RE-PROMPT=true`. The flag is written on skip/submit but never read anywhere in the codebase, so every acceptance re-prompts (and the modal overlays the inbox, blocking the next click until dismissed).
- **Evidence:** p2g-results.json G3 step + `npsReprompt: true` (G2 recorded `NPS skipped (writes directrefer_nps_submitted)` with `shown=1`); `src/components/NPSSurveyModal.tsx:12,84` writes the key; grep shows no reader; trigger `src/context/AppContext.tsx:1291-1292` (`setNpsOpen(true)` on every accept).
- **Severity:** LOW — annoyance/UX only; no data impact, modal is dismissible.
- **Suspected file:** `src/components/NPSSurveyModal.tsx` (no `localStorage.getItem('directrefer_nps_submitted')` gate) + `src/context/AppContext.tsx:1291-1292`.

---

## BUG-018 | Area 10 (H3) — FAQ search with no matches renders a blank card (no "no results" feedback)

- **Steps:** `/job-seeker/help` → type a real term (e.g. "referral") in "Search FAQs…" → then type gibberish (`zzqqxxnoanswer`).
- **Expected:** when zero FAQs match, show an explicit empty state ("No results found" / suggestion) instead of an empty container.
- **Actual:** filtering works (`filter "referral": visible question marks=2` → `filter gibberish: visible question marks=0`) but the no-match branch renders nothing: `filteredFaqs.map()` produces an empty `<Card>` — the user sees the FAQ heading + search box over a blank card with no explanation and no way to know the search is what emptied it (`no-result hint=false`).
- **Evidence:** p2h-results.json H3 steps (`filter gibberish: visible question marks=0; no-result hint=false`); source `src/pages/Help.tsx:72-80` (map with no empty-state condition).
- **Severity:** LOW — cosmetic/UX; results recover by clearing the search.
- **Suspected file:** `src/pages/Help.tsx:74-80` (no `filteredFaqs.length === 0` branch).

---

## BUG-019 | Area 10 (H1/H4) — icon-only action buttons have no accessible name (screen readers announce "button")

- **Steps:** with a screen reader (or Playwright's accessibility query), focus the bookmark toggle on a professional card (`/job-seeker/professionals`) and the delete control on a job-alert card (`/job-seeker/job-alerts`).
- **Expected:** every icon-only button exposes an `aria-label` (e.g. "Bookmark", "Delete alert").
- **Actual:** both render bare `<svg>` children with no `aria-label`/text: the card bookmark button returns `aria-label: null` (runtime-verified via `getAttribute('aria-label')` on the live button), and the alert trash button is the same pattern (`<Button variant="ghost" size="icon">…<Trash2/></Button>`). They are also nested inside the card `<Link>` (related to BUG-001's nested-interactive pattern), so their purpose is doubly unclear to assistive tech.
- **Evidence:** p2h-results.json H1 step `bookmark button aria-label: null ← icon-only button with NO accessible name`; `src/pages/FindProfessionals.tsx:84-89` (bookmark button, no label) + `src/pages/JobAlerts.tsx:240-241, 331-332` (trash button, no label).
- **Severity:** LOW — a11y defect; functionality unaffected for mouse users.
- **Suspected file:** `src/pages/FindProfessionals.tsx:84-89`, `src/pages/JobAlerts.tsx:240-241, 331-332` (add `aria-label`).

---

## BUG-020 | Area 12 (J5) — screening feature is unreachable: no in-app entry point to either screening route

- **Steps:** as student, apply to a job / receive an accepted referral / get a `screening_update` notification, then try to reach the screening flow through the UI (browse-jobs, job detail, Applications cards, notification deep-links). As recruiter, try to reach `/recruiter/screening`, `/recruiter/screening/:jobId`, `/recruiter/screening/analytics`.
- **Expected:** at least one in-app path (link, CTA, or notification deep-link) leads to `/job-seeker/screening/:jobId` once an application is in `screening` status, and a path to the recruiter screening queue.
- **Actual:** exhaustive grep + runtime — the ONLY `<Link>` to `/job-seeker/screening/:jobId` is `ScreeningResults.tsx:306` ("Retake Screening"), and `/job-seeker/screening-results/:jobId` is itself reachable only from a notification deep-link with `entity_type='screening'` (`Network.tsx getNotificationRoute`) — but **no code ever creates a notification with `entity_type='screening'`** (grep = 0 hits; `notifyScreeningUpdate` inserts `type='screening_update'` with no entity fields). Job-detail Apply → `submitApplication` only; the Applications card links to `/jobs/:id` only; the three recruiter screening routes have zero in-app links (grep for links to `screening/` returns only the ScreeningResults self-link). In p2j the entire flow was reachable only by typing the URL directly; after submit the app navigates to `/job-seeker/browse-jobs` (nowhere useful), and applications moved to `screening` status show no CTA anywhere.
- **Evidence:** p2j-results.json J5 (`0 in-app links to /screening/` across browse-jobs + job-detail + applications); grep `src` for `screening/` → `App.tsx:351,372,373` (routes), `MobileHeader.tsx:71` (title only), `ScreeningResults.tsx:306` (only link); grep `entity_type: 'screening'` → none; `src/lib/notifications.ts:163-185` (no entity fields written).
- **Severity:** HIGH — an entire V2 pipeline stage (candidate screening + recruiter review queue) can never be reached by normal navigation for either role; applications in `screening` status stall with no action path.
- **Suspected file:** `src/pages/Applications.tsx` (card CTA missing), `src/lib/notifications.ts:163-185` (screening notification lacks `entity_type`/`entity_id`), `src/pages/ScreeningResults.tsx:306` (only in-app entry, self-referencing).
- **Fix status:** **FIXED (uncommitted)** — (1) Applications cards (mobile + desktop) gain a **Take Screening** link → `/job-seeker/screening/:jobId` when status is `screening`; (2) desktop recruiter sidebar gains **Screening** → `/recruiter/screening` (mobile bottom nav already had it); (3) `notifyScreeningUpdate` now writes `entity_type='screening'` + `entity_id=<jobId>` (callers pass `attempt.job_id`); (4) post-submit navigation goes to `/job-seeker/screening-results/:jobId` instead of browse-jobs. Proven by `e2e/tests/screening-entry.spec.ts` (2 tests) + `src/lib/notifications.test.ts` (2 tests); lint OK, 124/124 unit green. **Related gaps left for triage (out of this bug's fix):** BUG-016 nulls entity fields on read, so the notification deep-link only works after that fix; `sa_select_own` RLS hides `screening_attempts` from recruiters, so the queue renders empty; `notify_user()` permits cross-user delivery only for `entity_type='referral'`, so screening notifications are written to the reviewer's own feed.

---

## BUG-021 | Area 9/12 (G2 root cause) — professional's accept runs candidate screening as the wrong user → RLS 403 silently reported as "Screening: Passed"

- **Steps:** as professional, accept a referral request (`handleAcceptWithScreening`) → watch the network tab and the post-accept result line.
- **Expected:** screening genuinely runs (attempt rows written) or a clear "screening skipped/unavailable" indication — never a fabricated pass.
- **Actual:** accept succeeds, then `runCandidateScreening(requesterId, requestId)` → `runScreening` → `evaluateCriterion` **INSERTs a `screening_attempts` row with `candidate_id=<student>` while authenticated as the professional** → RLS INSERT policy (candidate must be `auth.uid()`) → **403** → `runCandidateScreening` swallows the error and returns `{all_passed:true, summary:'Screening skipped'}` → ReferralInbox stores `passed:true` and renders **"Screening: Passed"**. The professional sees a green screening result for a screening that never ran; zero attempt rows are written for accept-time screening.
- **Evidence:** p2g-results.json `[pro] RESP 403 POST …/rest/v1/screening_attempts?select=*` (×2 — both accepts); source `src/pages/ReferralInbox.tsx:323-341` (accept-then-screen), `src/lib/v2/api.ts:117-129` (403 → `{all_passed:true,'Screening skipped'}`), `src/lib/v2/screening.ts:198-211` (insert under caller's auth), RLS `v2-schema/rls-policies.sql` (no policy letting a non-candidate insert).
- **Severity:** MEDIUM — false-positive trust gate: the UI reports a pass that never happened; no wrong data is written and the accept itself was the pro's explicit action.
- **Suspected file:** `src/lib/v2/api.ts:117-129` (must not convert an error into `all_passed:true`) + `src/lib/v2/screening.ts:198-211` (insert executed under the wrong identity; should be a SECURITY DEFINER rpc or run as the candidate).

---

## BUG-022 | Area 12 (J3) — submitting screening resurrects a withdrawn application (`state_history`: withdrawn → screening)

- **Steps:** as student, apply to a job → withdraw the application (status `withdrawn`) → later open `/job-seeker/screening/:jobId` directly and complete the full screening submit.
- **Expected:** a withdrawn application stays withdrawn (screening submit should be gated to eligible statuses, or require a fresh application).
- **Actual:** `handleSubmit` locates the (job, candidate) application row regardless of its status and calls `updateApplicationStatus(app.id, 'screening', user.id)` — the withdrawn row `f8064168-…` moved **`withdrawn → screening`** with no re-apply step, reappearing in the student's active pipeline and in the recruiter's candidate view. No transition validation rejects it (the state-history module validates referrals only; `isValidTransition` is permissive).
- **Evidence:** service-key read of `state_history` for `f8064168-5ff4-4329-9284-6023e2162f89`: `old_value=withdrawn → new_value=screening, changed_by=1f8eb347-…, 2026-12-13T08:01:21.646463+00:00` (preceded by `submitted→withdrawn` at `2026-12-12T19:10:16`); p2j-results.json J3 (submit succeeded on the withdrawn application); source `src/pages/ScreeningSubmit.tsx:171`, `src/lib/v2/applications.ts` (`updateApplicationStatus` has no status guard), `src/lib/v2/state-history.ts` (referral-only `REFERRAL_TRANSITIONS`).
- **Severity:** MEDIUM — pipeline state corrupted without user intent (own-account, reversible by withdrawing again), audit trail records an invalid transition, recruiter sees a resurrected candidate.
- **Suspected file:** `src/pages/ScreeningSubmit.tsx:143-186` (no `app.status` guard before update) + `src/lib/v2/applications.ts:updateApplicationStatus`.

---

## BUG-023 | Area 12 (J4) — one screening submission creates 18 attempt rows; attempt history shows "Attempt #18"

- **Steps:** complete a single screening submit (p2j J3) → reopen `/job-seeker/screening/:jobId` → read the Cooldown screen's attempt history.
- **Expected:** one submission = attempt #1; history lists one attempt.
- **Actual:** `handleSubmit` loops every active criterion and inserts one `screening_attempts` row per criterion (18 rows against the current 18 criteria), each `score:null, result:'pending', status:'pending_review'`; the history renders `attempt_number = allAttempts.length - idx` → **"#18"** for the candidate's FIRST screening (shot shows `#18` on the Cooldown card). The DB accumulates 18 placeholder rows per submit (plus a skills-assessment row with `criteria_id:null, job_id:null`), inflating attempt counts/analytics. Cooldown timing itself is correct (7 days from latest attempt).
- **Evidence:** p2j-results.json J4 (`cooldown=true`, badge `#18` after one submit) + shot `docs/qa/shots/P2J-J4-revisit-1280.png`; service-key read: 18 rows inserted `2026-12-13T08:01:18-20` (score null) + skills row `88890761` (`criteria_id`/`job_id` null); source `src/pages/ScreeningSubmit.tsx:143-186` (per-criterion loop), `:101` (`attempt_number: allAttempts.length - idx`), `:242/:347/:561` (`#{attempt_number}` render).
- **Severity:** LOW — misleading attempt counter/history and row bloat; no wrong decisioning.
- **Suspected file:** `src/pages/ScreeningSubmit.tsx:143-186, 101` (attempt_number should count submissions, and one submit should be one attempt row or per-criterion rows should not carry attempt numbers).

---

## BUG-024 | Area 12 (J1) — screening questionnaire renders 18 identical questions (3 unique criteria × 6 duplicates)

- **Steps:** open `/job-seeker/screening/:jobId` as the student (any job).
- **Expected:** each active criterion appears once — 3 questions for the seeded Experience/Skills/Education criteria.
- **Actual:** 18 cards / 18 textareas with only 3 distinct names — `[Experience×6, Skills×6, Education×6]` — all rows byte-identical (`description:null, job_id:null, track:null`, same `category` per name: `min_experience_years`/`required_skills`/`min_education`); the candidate must answer the same question six times and the footer counts "18 questions remaining". `getActiveCriteria` returns every active row for every job (no job filter, no dedupe, no unique constraint), so the duplicates reach every candidate. The rows were created outside the app (no app code path inserts this category; the in-app admin templates and the v2-schema seed use different names).
- **Evidence:** p2j-results.json J1 (dup names + counter "18 questions remaining") + shot `docs/qa/shots/P2J-J1-desktop-1280.png`; service-key read `screening_criteria?is_active=eq.true` → 18 rows = 6×{Education, Experience, Skills} identical; source `src/lib/v2/screening.ts:49-58` (`getActiveCriteria` — no dedupe), `v2-schema/migrate-v1-to-v2.sql:562-570` (seed inserts 8 differently-named rows — not the source).
- **Severity:** MEDIUM — every candidate's screening UX is degraded (3× repeated questions; 18 inserts per submit feed BUG-023).
- **Suspected file:** `src/lib/v2/screening.ts:49-58` (dedupe/unique-guard missing) + data remediation (delete 12 duplicate rows + unique index on `(name, category, coalesce(job_id,''))`); admin criteria management UI (blocked for QA — no admin credentials).

---

## BUG-025 | Area 14 (p2l L4) — FindProfessionals match-score fetch 406s for every non-student role (error silently swallowed)

- **Steps:** sign in as professional (or recruiter) → open `/professional/professionals` (own route) → watch the network tab.
- **Expected:** no 4xx on an own-role page; match scores either computed or gracefully absent.
- **Actual:** `FindProfessionals` unconditionally runs `findMatchesForJobSeeker(user.id, …)` whose first query is `profiles_job_seeker.select('*').eq('user_id', me).single()` — professionals/recruiters have **no** `profiles_job_seeker` row → PostgREST **406 (PGRST116, "no rows" for a singular request)** on every mount (×2 under dev React StrictMode) → `findMatchesForJobSeeker` throws `"Job seeker profile not found"` → `.catch(() => {})` swallows it → `v2Matches=[]`: the V2 match-score overlay/"best_match" ranking is silently missing for 2 of 3 roles.
- **Evidence:** p2l-results.json L4 — `[pro] RESP 406 GET …/rest/v1/profiles_job_seeker?select=*&user_id=eq.1630e8e0-35c6-49d7-b492-fe62f4fc723b` ×2, recorded only during the pro session (the only session that rendered FindProfessionals; student/recruiter were redirected from it); service-key read: `profiles_job_seeker` contains a row only for the student id; source `src/pages/FindProfessionals.tsx:416-424`, `src/lib/v2/matching.ts:187-193` (`.single()` + throw).
- **Severity:** LOW — page renders and lists professionals normally; only the additive match-score display is absent for pros/recruiters, plus console/network noise on every mount.
- **Suspected file:** `src/lib/v2/matching.ts:187-193` (use `maybeSingle()` and treat a missing profile as "no matches") + `src/pages/FindProfessionals.tsx:416-424`.

---

## BUG-026 | Area 14 (p2l2 shared-route probes) — app shell impersonates the URL's role on shared routes (student sees the professional sidebar and a "Referrer" chip)

- **Steps:** sign in as the student → manually open a shared utility route under a foreign prefix, e.g. `/professional/help` (same for `/professional/settings`, `/professional/messages`, `/professional/analytics`, `/professional/activity`, `/professional/notifications`; mirror cases: professional at `/job-seeker/*` shared routes, recruiter at `/job-seeker/settings` etc.) → compare sidebar, topbar role chip, avatar card and breadcrumb against the signed-in account.
- **Expected:** the shell (sidebar menu, role chip, avatar role label, breadcrumb) always reflects the signed-in user's own role; only the page content is shared across roles.
- **Actual:** `layout.tsx:160` — `const urlRole = getRoleFromPath(pathname) || role` (same pattern at :391 topbar and :437) — derives the navigation from the URL segment **first**, so at `/professional/help` a **student** gets the professional sidebar ("Dashboard / Profile / Find Candidates / More"), the topbar chip **"Referrer"** (the professional's label, `constants.ts:15`) and the avatar card line "E2E Test Student / **Referrer**", plus breadcrumb "Professional > Help & Support". Page content itself stays the viewer's own (no data leak — content and fetches are viewer-scoped), but every impersonated menu item then bounces via RequireRole, so the chrome misstates both the user's role and where the links lead. The viewer's own nav marker (`a[href="/job-seeker/dashboard"]`) was absent on **all 11** shared-route probes.
- **Evidence:** screenshot `docs/qa/shots/P2L2-L1-stu-1280.png` (student at `/professional/help`: pro sidebar, "Referrer" chip, "E2E Test Student / Referrer" card, "Professional" breadcrumb); p2l2-results.json L1/L2/L3 shared steps (`stayed=true ownNavMarker=false` ×11, content lengths 391–1065 = pages render); source `src/components/layout.tsx:160, 391, 437`, `src/data/constants.ts:14-15`.
- **Severity:** LOW — no data exposure (shared routes serve the viewer's own data); misleading identity/nav chrome only on manually entered foreign-prefixed shared URLs (all in-app links use the viewer's own prefix, and guarded routes redirect before rendering).
- **Suspected file:** `src/components/layout.tsx:160` (sidebar), `:391` (topbar), `:437` — should prefer the viewer's `role` and use URL-role only for admin viewing-as.
