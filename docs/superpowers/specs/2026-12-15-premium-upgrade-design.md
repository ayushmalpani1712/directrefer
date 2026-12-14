# DirectRefer premium upgrade: plan for approval

Date: 2026-12-15. Starting point: branch `upgrade` at `ad65678`. Nothing has been changed yet.

Supporting notes, all in the same scratchpad folder: `inventory.md` (full feature list, about 410 lines), `bugs.md`, `pwa-perf.md`, and the screenshots in `before/` (111 shots: public pages and each role at 390, 768 and 1440 px, plus `log.json` with the errors each page logged).

---

## 1. What the product is today (short version; full list in inventory.md)

**Roles:** job seeker, professional (referrer), recruiter, admin. Admins can "View as" another role.

**Public pages:** Landing, About, Contact, Help, Guides (+ topics), 4 audience pages, Referral Jobs, Company Referral SEO pages (`/referral/:company/:role/:location`), Data Hub, public profiles (job seeker, professional, company), legal pages, error pages (403, 404, 500).

**Account pages:** Login (frozen), Forgot password, Reset password, Verify email, the sign-in callback.

**Job seeker:** Dashboard, Profile (projects, skills, experience, resume upload and preview), Find Professionals, Browse Jobs, Job Detail, Request Referral, My Referrals (cancel, mark applied, CSV), Applications, Screening (take it, see results), Job Alerts, Bookmarks.

**Professional:** Dashboard, Profile, Referral Inbox (accept, decline, advance, message), Talent Search, Find Professionals, Browse Jobs.

**Recruiter:** Dashboard, Jobs (post a job, applications, bulk shortlist or reject, pipeline kanban), Talent Search, Screening queue and analytics, Job Analytics, Profile.

**Shared:** Messages (attachments, resume share), Notifications, Activity, Analytics (PNG, PDF and CSV export per chart), Settings, Help, command palette (Ctrl/Cmd+K).

**Admin (13 screens):** Overview, Users (Master User Editor, CSV), Approvals, Moderation, Analytics, Acquisition, Settings (kill switches, GDPR export), Audit log, Referrals, Incentives, Screening queue, Reviewer scoring, plus the shared pages.

**App frame:** sidebar, top bar, phone header and 5-tab bottom bar, onboarding overlay and checklist, cookie banner, session timeout (warns at 30 min, signs out at 35), install prompt, announcement banner, NPS survey, an "update available" check every 5 minutes.

**Emails:** only password reset actually sends (through Resend). Referral accepted/declined and the 3-day reminder call `/api/send-email`, which doesn't exist, so they **never send**.

**Notifications:** in-app list plus live updates. Browser pop-ups appear only while the app is open. There is **no real push**: no VAPID key, and the service worker has no push handler.

**Payments:** none. "Billing" is a locked "Coming soon" tab. Incentives are points only, approved by an admin.

**Chrome extension:** broken. It never loads its config and has no icons. Out of scope unless you want it.

---

## 2. Bugs and risks by severity (new findings; the earlier QA-BUGS 001–026 still apply)

### Security
One critical, five high and several medium access-control findings. The details stay in the local, untracked `docs/audit-2026-12/security.md` until they are fixed and applied to live, because this repo may be public. They are fixed in Step 1.

### HIGH (bugs)
- **B1.** Referral actions fail silently. Accept, decline, submit, mark applied, update application and send message all show success even when nothing was saved, and the follow-ups (notification, points, NPS prompt) still fire. The "Applied" button never saves at all.
- **B2.** An idle tab signs you out everywhere, including the tab where you're typing, so the form is lost.
- **B3.** The screening result goes to the recruiter, not the candidate, and reads "has been pass". Screening submit ignores errors and awards points before anyone reviews it.
- **B4.** Every signed-in page throws `400 GET /referrals` (BUG-004 enum). Settings throws three 403s.
- **B5.** The inbox "Advance" button skips the pipeline rules: it saves only the stage, sends no notification and can skip "accept".

### MEDIUM (bugs)
- A cancelled referral can come back: the professional's inbox never refreshes, and accept doesn't check the current status.
- One failed fetch empties My Referrals or Messages.
- Reminders would be sent again every session.
- Settings says "saved" even when the save failed.
- Recruiter bulk actions ignore errors.
- The project-save fix only covers projects; skills, experience and the rest still race.
- Messages: a failed upload still sends an empty file message, and a double Enter sends twice.
- Request Referral: a double-click creates two requests, the daily cap isn't enforced, and a cancelled request blocks asking the same person for the same role again.
- Admin kill switches (maintenance mode, logins and so on) are saved but never read.
- Impersonation can't be started from anywhere.
- Recruiter analytics and screening pages show data from all recruiters, not just yours.

### LOW
- Password minimum is 6 characters on Login and Settings but 8 on Reset.
- Own cancel triggers your own notification.
- An open thread still counts as unread.
- Nested-link warnings (`<a>` inside `<a>`) on Topbar, Audience and Guides.
- `/p/:slug` link leads to a 404.
- Cookie banner comes back after Reject.
- NPS survey can reappear.

**Login page (frozen) items to report, not change:** "SSO Protected" in the footer, which isn't true for email login. The 6-character password minimum. The committed BUG-002 fix, which changed one line in `Login.tsx` (lockout now triggers; no visual change).

### Performance
- Initial download is about 1.22 MB (352 KB compressed) on Landing and about 1.25 MB on the dashboard.
- Signed-in pages take 5–10 s to settle because of four unlimited "load everything" queries on every start (all professionals, all candidates, every message of every conversation).
- pdfjs adds 126 KB compressed to Messages, Inbox and Profile.
- framer-motion and a 57 KB compressed UI bundle always load. Landing also pulls in the whole app frame.

### PWA
- Offline fallback is broken: users get the browser's own error page.
- No push notifications at all.
- The install prompt often misses the browser's install event and shows to first-time visitors on top of the cookie banner.
- On iPhone, headers sit under the status bar and there is no splash screen.
- Manifest gaps: no plain 512 icon, the screenshot is the wrong shape, tablets are locked to portrait, and shortcuts cover job seekers only.

### Design (from screenshots)
- Every page has two or three stacked titles: breadcrumb, then "Dashboard", then a hero line. Referral Requests shows its title twice.
- Main actions are hidden. A job seeker's sidebar shows only Dashboard, Profile and Browse Jobs; Referrals, Messages and Find Professionals sit under "More". The professional's sidebar hides Referral Requests the same way.
- Stat cards are large and mostly empty. On phones they stack one per row and fill the whole screen, because a global rule collapses every grid.
- Empty chart frames take up large blank areas, and the landing "Your next referral" section renders empty.
- Referral status is only a coloured badge: no timeline, no next step.
- Made-up numbers: "Profile Views 51, +12%" is random, RecruiterPublic stats are hard-coded, Data Hub is all mock data, and the student mobile trust score is hard-coded.
- About 1,560 hard-coded colours, 347 pixel font sizes and two competing card systems.

---

## 3. What I'll build (in this order, each step its own small commit)

**Branch:** `premium` from `upgrade` (`ad65678`). Nothing goes to main, and nothing is deployed.

### Step 0: Safety net
1. Login screenshot baselines exist; extend them to the iPhone and Android sizes.
2. Make the e2e setup stop deleting accounts on the live database: update the test users in place instead of deleting and recreating them.
3. Keep the "before" screenshots for the report.

### Step 1: Security and data integrity (root causes)
1. Database migrations 62 onward, one per finding. Each is tested on staging, can be re-run safely, deletes nothing and has a rollback script. The detailed list is in the local security notes.
2. **App side:**
   - Every save checks it actually saved; failed saves roll back with a clear error.
   - Follow-ups (notifications, points, toasts) only fire after a successful save.
   - Buttons disable while saving.
   - Sign-out is per tab, and a tab's timeout checks activity in your other tabs first.
3. Fix B3–B5 and the medium and low bugs listed above (BUG-004 enum, 403s, nested links, `/p/:slug`, cookie Reject, NPS).

### Step 2: Speed
1. **Paged, filtered queries instead of the four "load everything" queries:**
   - Candidates load only for professionals and recruiters.
   - The inbox loads the last message plus an unread count.
   - A thread's messages load when you open it.
2. Load pdfjs and framer-motion only when needed, drop the forced vendor bundles, and move `Logo` out of the app-frame code.
3. Targets: Landing under 180 KB compressed JS, and the dashboard showing real content in under 2 s on a warm cache.

### Step 3: Design system, based on Login
Taken from Login: near-black background, Plus Jakarta Sans headings, Inter body, the brand blue, rounded-xl fields with soft borders, quiet glass-like cards.
1. Define the scale for spacing, type, colour, shadow, radius and motion once, as CSS variables and in the Tailwind config.
2. Remove the global `!important` phone overrides that distort checkboxes and collapse every grid.
3. One set of components: Button, Input, Select, Textarea, Card, Table, Modal or Sheet, Toast, Badge, StatusBadge, PageHeader, StatTile, EmptyState, ErrorState with Retry, Skeleton, Timeline, FilterBar.
4. Login keeps its own frozen copies of anything it shares, checked by pixel comparison after every step.

### Step 4: Every page
1. **App frame:**
   - One clear page header instead of the stacked titles.
   - The sidebar shows each role's main pages directly (job seeker: Dashboard, Find Professionals, My Referrals, Jobs, Messages; professional: Dashboard, Referral Requests, Messages, …), with "More" for the rest.
   - Keyboard shortcuts and visible focus everywhere.
   - Wide screens get side panels instead of stretched cards.
2. **Referral timeline (job seeker and professional):**
   - Each referral shows Requested → Under review → Accepted → Referral submitted → Applied → Outcome, with dates and who acted.
   - A "next step" line, e.g. "Waiting for Priya, usually replies in 2 days", or "Referral submitted, apply on the company site, then tap Mark applied".
   - Every step comes from data that already exists (status, pipeline_stage and the state history).
3. **Dashboards:**
   - One main action per role:
     - job seeker: Request a referral
     - professional: Review new requests
     - recruiter: Post a job or review applicants
     - admin: approvals waiting
   - Compact stats.
   - Remove made-up numbers: show the real figure if one exists, otherwise hide the tile.
4. **Find Professionals, Talent Search and Browse Jobs:** a sticky filter bar with filter chips, the filters saved in the URL, result counts, a clear "no results" state with a "Clear filters" button, and skeleton loading.
5. **Onboarding:** replace the 3-step popup with a short checklist on the dashboard tied to real profile completeness. The popup's three steps survive as checklist items.
6. **Profiles, Settings, Messages, Notifications, Analytics, Recruiter Jobs and Screening:** same components; loading, empty, error and success states on every screen; phone versions get the features they're missing today (Professional Profile editing, full Recruiter profile, resume share in Messages, the Switch-role tab, the Screening skills and video steps).
7. **Public pages:**
   - Landing, About, Audience, Guides, Company Referral, Contact, legal, error pages.
   - No made-up testimonials, stats or logos; the flagged claims follow your answer to Q1.
   - Short, confident copy.
8. **Admin:** the same design system and table component. Hook the kill switches up so they actually take effect (maintenance mode, sign-in methods, referral requests, jobs, messaging), and add a way to start impersonation (see Q4).
9. **Motion:** 150–250 ms fades and slides, page transitions in the installed app, and nothing animates when the user has reduce motion turned on.

### Step 5: PWA
1. **Service worker:**
   - Cache-first for hashed files, with old caches cleaned up on each release.
   - A real offline screen and an "Update available, Refresh" prompt.
   - Never cache Supabase data.
2. **Manifest:** a plain and a maskable 512 icon, a narrow phone screenshot, shortcuts for each role, and no tablet orientation lock.
3. **iPhone:** status-bar safe areas, splash screens and the theme colour.
4. **Install prompt:** catch the install event early, show it only after sign-in and a useful moment, use a snooze instead of hiding it forever, and give correct steps for Safari on iOS.
5. **Phone fit:** bottom bar with at least 48 px touch targets; forms stay usable with the keyboard open (visualViewport and scroll-into-view).
6. **Notifications:** keep today's in-app and while-open notifications working. For real push see Q3.

### Step 6: SEO and accessibility
1. Title, description, canonical URL and social tags for each page, plus a sitemap built during the build.
2. Public profile pages can be indexed.
3. WCAG AA: contrast (including white text on the brand blue), labels, names on icon-only buttons, keyboard-reachable cards and upload areas, a proper dialog for the phone sheet.
4. Lighthouse target is 90+ on Landing and the dashboard (phone and desktop).

### Step 7: Checks and report
1. Recheck every item in inventory.md.
2. Test each role at 390, 768 and 1440 px in Chromium and WebKit (Safari engine).
3. Test the installed app in Chromium, with phone emulation for Android and iPhone.
4. Build, lint, unit and e2e (non-destructive setup); Lighthouse; Login pixel comparison.
5. Before and after screenshots, the change list, bugs fixed, what I could not test, and deploy and rollback steps.

---

## 4. Behaviour changes and removals, for you to confirm
1. Random or hard-coded numbers are removed or replaced with real data: Profile Views, RecruiterPublic stats, the student mobile trust score, the Data Hub mock. Data Hub gets a "Sample data" label or real numbers.
2. The onboarding popup becomes a dashboard checklist; the content is kept.
3. Buttons that do nothing get wired to real behaviour: recruiter job Edit and Pause, phone Message and Request, phone Verify. The Help "ticket" form stays email-based, but is labelled honestly.
4. Privacy toggles are saved to your account and actually applied, instead of only living in the browser.
5. The referral rules get stricter: you can only cancel while a request is pending or under review, and only the professional can move it forward. A cancelled request no longer blocks asking again.
6. Screening points are awarded when the candidate passes, not when they submit.
7. Sign-out after idle time ends only that tab's session, not every tab.
8. Password minimum becomes 8 everywhere except on Login, which is frozen (see Q5).

## 5. New packages
None planned. The service worker stays hand-written and gets improved rather than replaced with Workbox; the improvements are listed in Step 5. Lighthouse and WebKit run through tools already installed (`npx lighthouse` is fetched on demand and not added to package.json; Playwright WebKit browser download). If something turns out to need a package, I'll explain why in the report.

## 6. Risks
- **Live database:** there is only one Supabase project, and it is production. Every security fix is a SQL migration. They're written so they can be re-run safely, delete nothing and come with a rollback script, but they still change production (Q2).
- **Breaking the app:** tighter rules can break flows that depended on the loose ones. Mitigation: each migration ships with the matching app change and an e2e test, and is applied one at a time.
- **Size:** this is many days of work. I'll commit in small steps, keep PLAN.md progress current, and you can stop me after any step.
- **Login:** shared CSS and components change around it. Mitigation: frozen copies for Login plus a pixel comparison after every step.
- **Real devices:** I can't hold a phone. Emulation will be used for Android and iPhone; I'll give you a 10-minute device checklist.

## 7. Owner decisions (2026-12-15, plan approved)
0. The 23:33 commits (`c04e457`, `3e4c73a`, `ad65678`) were reviewed before building on them. Their known flaws are fixed in Step 1, and migration 61 is never applied as written.
1. Landing copy may be rewritten and admin is redesigned. **Remove every unverified claim** (company names, "50+ companies", "Inc.", the 46% stat, the illustrative numbers) and don't replace them with invented ones.
2. **Staging first.**
   - Copy the schema and policies, use dummy data, and test every role there.
   - Before touching live: back up the database, show the owner the migrations and rollback scripts, and **wait for the go-ahead**.
3. Build **referral emails through Resend** and **real web push**, both with opt-in and opt-out. Keep in-app notifications. Testing never emails real users (staging only, using test addresses).
4. "Act as user": admin-only, read-only, logged, and **enforced on the server**.
5. Login design stays the same. Only two changes:
   - "SSO Protected" becomes "Encrypted connection".
   - New passwords need at least 8 characters; existing shorter passwords must still sign in.
6. Fix the Chrome extension **after** the website and PWA are done.
7. Finish every unfinished or broken feature and test each one. Report what needs keys or setup from the owner.
8. No production deploy without approval.
