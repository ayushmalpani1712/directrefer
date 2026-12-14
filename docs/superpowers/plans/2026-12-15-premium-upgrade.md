# DirectRefer Premium Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the DirectRefer website and PWA feel like a premium, trusted product, fix the audited bugs and security holes at the root, and finish every half-built feature. No feature is lost.

**Architecture:**
- The React 19 + Vite SPA stays.
- A token layer in `src/index.css` and `tailwind.config.js` feeds one set of components in `src/components/ds/`.
- Pages move onto those components one at a time.
- Referral state changes go through one `transitionReferral()` path, which becomes a server-side RPC once staging exists.
- Push uses Web Push (VAPID) with a `push_subscriptions` table and a Vercel function. Email goes through `api/send-email.js` (Resend).

**Tech Stack:** React 19, TypeScript 5.9, Vite 7, Tailwind 3, shadcn/Radix, framer-motion, Supabase, Vercel functions, Vitest, Playwright.

**New dependency:** `web-push` (server only, in `api/`). It signs and sends VAPID push messages, and doing that by hand would mean hand-rolling ECDH/HKDF encryption. Nothing else is added.

**Spec:** `docs/superpowers/specs/2026-12-15-premium-upgrade-design.md` (sections 3, 4 and 7 are binding).

## Global Constraints
- **Login stays visually frozen.** `npx playwright test -c playwright.visual.config.ts` must pass with zero different pixels after every task.
- No invented testimonials, statistics, company names or logos anywhere. Remove "Google • Microsoft • Amazon • 50+ companies", "Direct Refer, Inc.", the 46% stat and the illustrative numbers.
- Nothing is applied to the live database. Migrations go in `database/62+`, are tested on staging, and each has a matching `database/rollback/NN-*.sql`.
- Tests never email real users; they use `delivered@resend.dev`-style addresses on staging only.
- No production deploy.
- No code comments unless needed (AGENTS.md). Use `@/` imports and the `cn()` utility.
- Every task ends green on: `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint src --quiet`, `npx vitest run`, `npm run build`.
- Motion: 150–250 ms, `ease-out`, and none under `prefers-reduced-motion`.
- Touch targets are at least 44×44 px on phones; the bottom nav is 48 px or more.
- Accessibility: WCAG AA contrast, visible focus rings (`ring-2 ring-primary/60 ring-offset-2 ring-offset-background`), names on icon-only buttons.

## Review Focus
1. **A save fails (network drop, RLS returns 0 rows).** The UI rolls back, shows an error, and fires no follow-ups. Tested in Task 4 (`transitionReferral` returns `{ok:false}` on 0 rows) and Task 5 (rollback).
2. **Double click or double Enter on submit buttons.** Exactly one write. Tested in Task 6 (RequestReferral, Messages, Cancel).
3. **Two tabs open, one idle.** The active tab is never signed out. Tested in Task 7.
4. **App opened offline or on a flaky connection.** The offline screen appears, not the browser's error page, and an update never strands a stale bundle. Tested in Task 20.
5. **Phone keyboard open on a form.** The focused field stays visible above the keyboard and the bottom nav. Checked in Task 21 with the WebKit iPhone and Pixel profiles.

---

## Phase A: Foundation (no database needed)

### Task 1: Design tokens
**Files:**
- Modify: `src/index.css` (`:root`, `.light`, utilities; remove the global `!important` phone grid, `space-y` and button rules at about lines 451-490 and 625-640)
- Modify: `tailwind.config.js` (colors `success`/`warning`/`info`/`error`, `fontSize` scale, `transitionDuration` `fast:150`/`base:200`/`slow:250`, radius `card:1rem`, `field:0.75rem`)

**Values (from Login):**
- `--background 0 0% 0%`; `--card 0 0% 100% / 0.04` as a surface via `.surface`; `--border` white at 8%.
- Display font is Plus Jakarta Sans bold with tight tracking; body font is Inter.
- Type scale: 12/13/14/16/18/20/24/30/36/48.
- Spacing on a 4 px grid.

**Produces:** Tailwind classes `text-success`, `bg-warning/10`, `duration-fast`, `rounded-card`, `rounded-field`, `.surface`, `.surface-raised`, `.focus-ring`.

**Steps:**
- [ ] Add the tokens.
- [ ] Remove the global phone overrides and re-check the phone layouts of Dashboard, Referrals, Find Pros and Settings with the screenshot script.
- [ ] Login visual check passes.
- [ ] The four gates pass.
- [ ] Commit.

### Task 2: Design-system components, `src/components/ds/`
**Create:** `Button.tsx`, `Field.tsx` (Input, Textarea and Select wrappers with label, hint and error), `Surface.tsx` (Card), `PageHeader.tsx`, `StatTile.tsx`, `StatusBadge.tsx`, `EmptyState.tsx`, `ErrorState.tsx` (with `onRetry`), `Skeletons.tsx`, `DataTable.tsx`, `Modal.tsx` (Radix Dialog; becomes a bottom sheet under 640 px), `FilterBar.tsx`, `Timeline.tsx`, and `index.ts`.

**Interfaces:**
- `PageHeader({ title, description?, actions?, back? })`
- `StatTile({ label, value, hint?, icon?, href? })`
- `StatusBadge({ status: ReferralStatus | ApplicationStatus | 'active' | … , size? })`
- `ErrorState({ title?, message?, onRetry })`
- `EmptyState({ icon, title, description?, action? })`
- `Timeline({ steps: TimelineStep[] })` with `TimelineStep = { key, label, state: 'done'|'current'|'upcoming'|'failed', at?: string, by?: string }`
- `FilterBar({ search, onSearch, chips: {key,label,active,onToggle}[], count, onClear })`
- `Modal({ open, onOpenChange, title, description?, children, footer? })`

**Rules:**
- `ui/button.tsx` and `ui/input.tsx` keep their defaults because Login uses them. The new look lives in `ds/`.
- Remove the old duplicates (`ui/stat-card`, `ui/empty-state`, `ui-kit` StatCard/EmptyState) only after their last import moves over (Task 14).

**Test:** `src/components/ds/ds.test.tsx`:
- `ErrorState` calls `onRetry` on click.
- `Timeline` marks `aria-current="step"` on the current step.
- `StatusBadge` renders the human label (for example `referral_submitted` shows "Referral submitted").

**Steps:** write the test → it fails → build the components → it passes → gates → commit.

### Task 3: App frame
**Modify:** `src/components/layout.tsx` (`navFor`, Topbar, page wrapper), `src/components/MobileBottomNav.tsx`, `src/components/mobile/MobileHeader.tsx`.

**Primary navigation per role (no "More" for these):**
- Seeker: Dashboard, Find professionals, My referrals, Jobs, Messages.
- Pro: Dashboard, Referral requests (with a count), Messages, Find candidates.
- Recruiter: Dashboard, Jobs, Screening, Talent, Messages.
- Admin: Overview, Users, Approvals, Referrals.
- The rest stays under More.

**Other changes:**
- The shell uses the viewer's role, not the URL (BUG-026).
- Remove the duplicated breadcrumb and page title; pages render their own `PageHeader`.
- Fix the nested `<a>` in Topbar.
- Use the top safe-area inset in the sticky headers.

**Test:** add to e2e `ui-integrity.spec.ts`: a student at `/professional/help` sees the `/job-seeker/dashboard` nav link. Screenshot check at 390/768/1440.

**Steps:** implement → screenshots → gates → commit.

## Phase B: Correctness (app side)

### Task 4: One referral transition path
**Modify:** `src/lib/db.ts` (replace `updateReferralStatus`, `submitReferral`, `cancelReferral` and `updateApplicationStatus` with one function).
**Create:** `src/lib/referralFlow.ts` (pure state machine) and `src/lib/referralFlow.test.ts`.

**Interfaces:**
- `type ReferralAction = 'review' | 'accept' | 'decline' | 'submit' | 'mark_applied' | 'close' | 'cancel'`
- `nextState(current: ReferralStatus, action: ReferralAction, actor: 'requester'|'professional'): { status, pipelineStage, progress } | null`
- `transitionReferral(id: string, action: ReferralAction, reason?: string): Promise<{ ok: true; row: ReferralRow } | { ok: false; error: 'conflict'|'forbidden'|'network' }>`
  - Phase B: a guarded UPDATE with `.in('status', fromStatuses)` and `.select()`, where 0 rows means `conflict`.
  - Task 12: the body becomes `supabase.rpc('referral_transition', …)`.

**Allowed transitions:**
- Professional: requested→under_review, requested|under_review→accepted, requested|under_review→declined, accepted→referral_submitted.
- Requester: requested|under_review→cancelled (shown as "Withdrawn"), referral_submitted→application_submitted, application_submitted→closed.

**Tests:**
- Every allowed pair returns a state.
- A disallowed pair returns null (for example a requester trying accept, or a cancel after accepted).

**Steps:** test → fails → implement → passes → commit.

### Task 5: AppContext uses `transitionReferral`
**Modify:** `src/context/AppContext.tsx` (`setRequestStatus`, `advancePipelineStage`, `submitReferral`, `cancelReferral`, `updateApplicationStatus`), plus `ReferralInbox.tsx`, `MyReferrals.tsx` and the Dashboard callers.
- Each action is `async (…) => Promise<boolean>`: an optimistic update, an await, a rollback on `!ok`, and follow-ups (notify, audit, incentive, NPS, email, success toast) only after `ok`.
- Fetch errors keep the previous list instead of replacing it with `[]` (fetchReferrals and fetchConversations throw, and callers catch).
- The professional inbox gets a realtime subscription on `professional_id=eq.me`.
- **Test:** `src/context/referralActions.test.ts` mocks `transitionReferral` to `{ok:false}` and asserts state is restored and `notify` is not called.

### Task 6: Duplicate submits and swallowed errors
**Modify:**
- `RequestReferral.tsx`: set `sending` before any await; enforce `canSendReferral`.
- `Messages.tsx`: clear the draft and lock synchronously; a failed upload aborts the send; 10 MB limit with an allowed type list; the open thread is marked read.
- `MyReferrals.tsx` Cancel: show a pending state.
- `Settings.tsx`: preference upserts check `error`; privacy toggles are saved to the profile columns that exist (via the probes), otherwise disabled with a "coming soon" note.
- `RecruiterJobs.tsx` bulk actions and `RecruiterScreening.tsx` update: check `error`.
- `ScreeningSubmit.tsx`: insert errors are shown; the +5 points move to the pass review.
- `notifyScreeningUpdate`: delivers to the candidate with the real job title.
- Cookie Reject is persistent (`hasCookieConsent` treats `rejected` as decided).
- NPS checks the submitted flag.
- `/p/:slug` becomes `/professionals/:id`.
- The `'closed'` status is removed from the enum query (BUG-004).
- The Settings 403 probes run only for tables the role can read, or are removed.

**Tests:** unit tests for the cookie consent and the NPS gate, plus one e2e double-click test on RequestReferral (staging).

### Task 7: Session timeout across tabs
**Modify:** `src/components/SessionTimeout.tsx`, `src/context/AuthContext.tsx`.
- The last activity is stored at `localStorage['dr_last_activity']`.
- Timers re-read it before warning or signing out, and listen to `storage` events.
- Sign out with `signOut({ scope: 'local' })`.
- `SessionTimeout` uses CSS transitions, not framer-motion.

**Test:** `SessionTimeout.test.tsx` with fake timers: another tab's activity at minute 34 means no sign-out at 35.

## Phase C: Speed

### Task 8: Bundle
- Move `logClientError` and `logAdminAction` into `src/lib/log.ts`; `db.ts` re-exports them.
- `Logo` moves to `src/components/Logo.tsx`.
- `ResumePreview` loads pdfjs with a dynamic import.
- Remove the `vendor-ui` and `vendor-motion` `manualChunks`.
- Drop Inter 800 and 900.
- **Check:** the Landing initial JS is at most 180 KB gz (measure from `dist` with a small script in the scratchpad), and `SessionTimeout` doesn't pull in framer-motion.

### Task 9: Data loading
- `fetchProfessionals({ limit, offset, filters })` selects public columns only (no email or mobile).
- `fetchCandidates` runs only for pro and recruiter, paged.
- `fetchConversations` returns the last message and unread count via one query on `messages` ordered and limited per conversation, or the `conversation_summaries` view (migration 67).
- `fetchThread(convId, before?)` loads messages on open.
- Find Professionals and Talent Search page through `useInfiniteQuery`.
- **Check:** the dashboard's network requests on the first load are 12 or fewer, and none has an `in.(` list over 100 ids.

## Phase D: Database (staging first, then shown to the owner before live)

### Task 10: Staging bootstrap
**Create:**
- `scripts/staging/dump-live.mjs`: a read-only `pg_dump --schema-only` of the public, storage-policy and auth-trigger parts, plus a full `-Fc` backup to `C:\Users\ayush\Backups\directrefer\`.
- `scripts/staging/restore.mjs`
- `scripts/staging/seed.mjs`: dummy users for every role (`*@directrefer.test`, Resend test inboxes for email), jobs, referrals in every status, conversations and applications.

**Check:** `node scripts/staging/seed.mjs` is idempotent, and the app runs with `.env.staging.local` via `npm run dev:staging` (`vite --mode staging`).

### Task 11: Security migrations 62–66 plus rollbacks
- Write them from the local `docs/audit-2026-12/security.md` against the dumped live schema.
- Each has a pre-check (read-only probe), the change, a post-check, and a rollback file.
- The e2e `security.spec.ts` on staging proves each hole is closed and the matching legitimate flow still works:
  - signup as each role;
  - verify email;
  - view a public profile;
  - get the resume link for an accepted referral;
  - toggle the show-on-find setting;
  - suspend and unsuspend.

### Task 12: Referral RPC, migration 66
- `referral_transition(p_id uuid, p_action text, p_reason text)` is SECURITY DEFINER and implements Task 4's table, using live enum values from the dump.
- It replaces migration 61.
- The body of `transitionReferral` switches to the RPC.
- e2e: the full pipeline for both roles on staging, plus an illegal transition returning `conflict`.

### Task 13: Read-only admin impersonation, migration 68 plus `api/impersonate.js`
- `POST /api/impersonate {targetId}` checks the caller is admin (server-side `is_admin`), writes `admin_audit_log`, and returns a short-lived, read-only view token.
- Reads then go through `GET /api/impersonate/view?section=` using the service role, filtered to the target, with **no write endpoints**.
- The UI gets an "Act as (read-only)" button in Admin Users and a banner with Exit; every page in this mode disables write actions through the `useReadOnly()` hook.
- e2e: a non-admin gets 403, an admin sees the target's referrals, write buttons are disabled, and the audit row exists.

## Phase E: Pages
For each task: `PageHeader`, `ds` components, loading, empty, error and success states, phone parity, short copy (stop-slop), and screenshots at 390/768/1440 compared with `before/`.

### Task 14: Dashboards
- Seeker, Pro and Recruiter dashboards, plus Admin Overview.
- One primary CTA per role and compact `StatTile`s.
- Remove random or hard-coded numbers: profile views are real if `profile_views` exists, otherwise the tile is hidden.
- The onboarding overlay becomes an `OnboardingChecklist` card with real completeness.

### Task 15: Referral timeline
- In `MyReferrals.tsx`, `ReferralInbox.tsx` and the referral detail sheet, each item opens a `Timeline` built from `nextState` order, plus `state_history` timestamps when readable.
- **Next step copy per state:**
  - requested: "Waiting for {name} to review. Most replies come within a few days."
  - accepted: "{name} will submit your referral. You'll get a notification."
  - referral_submitted: "Apply on the company site, then tap Mark as applied."
  - application_submitted: "Good luck. Close this when you hear back."
  - declined or withdrawn: "Try another professional at {company}."
- Professional variants of the same states.

### Task 16: Search and filters
- `FindProfessionals`, `TalentSearch`, `BrowseJobs` and `ReferralJobs` use `FilterBar`, keep filters in URL search params, show counts, have a "Clear filters" empty state and skeletons.

### Task 17: Profiles, Settings, Messages, Notifications, Activity, Analytics, Applications, Jobs, Screening, Bookmarks, Job Alerts
- Restyle these pages.
- Phone parity: Professional Profile editing, full Recruiter profile editing, resume share in Messages, the Switch-role tab, the Screening skills and video steps.
- Dead buttons wired: recruiter job Edit and Pause call `updateJob`; phone Message and Request on ProfessionalProfile use the desktop handlers; phone Verify opens `VerificationModal`.

### Task 18: Public pages
- Landing, About, Audience, Guides, Company Referral, Contact, Help, legal and error pages.
- Remove the unverified claims listed in Global Constraints.
- Fill the empty "Your next referral" section from real public professionals, or hide it.
- Data Hub labels its mock data "Sample data".

### Task 19: Admin
- All 13 screens use `PageHeader`, `DataTable` and `FilterBar`.
- Kill switches take effect:
  - `maintenance_mode` shows a maintenance screen to non-admins;
  - the `referral_requests`, `job_postings` and `messaging` switches disable those actions with a notice;
  - the auth switches hide sign-in methods **on Signup only**, because Login is frozen. Record it in the report.
- Incentive approvals are audit-logged.
- Announcement targeting is stored.

## Phase F: PWA, notifications and email

### Task 20: Service worker and offline
**Modify:** `public/sw.js`, `public/sw-register.js`, `public/manifest.json`, `index.html`.
**Create:** `public/offline.html`.
- Hashed `/assets/*` are cache-first, with per-build cache names via an injected `__BUILD_ID__` (Vite plugin in `vite.config.ts`) and old caches deleted on activate.
- Navigations are network-first with `offline.html` as the fallback.
- No caching of Supabase or `/api`.
- "Update available": the service worker's `waiting` state triggers a toast with Refresh, which posts `SKIP_WAITING`.
- `push` and `notificationclick` handlers.
- iOS: `apple-mobile-web-app-*` metas, startup images, safe-area padding.
- Manifest: plain and maskable 192/512 icons, a narrow screenshot, role shortcuts, no orientation lock.
- **e2e `pwa.spec.ts`:** the service worker registers; going offline and reloading shows `offline.html`; a new build triggers the update toast.

### Task 21: Install prompt and phone ergonomics
- `InstallPrompt` captures `beforeinstallprompt` in `main.tsx`.
- It shows after sign-in on a second visit, snoozes for 14 days, and gives Safari-only iOS steps.
- `useKeyboardInset()` uses `visualViewport` to pad forms and hide the bottom nav while typing.
- Page transitions are fades in standalone mode.

### Task 22: Web push end to end, migration 69 plus `api/push.js`
- `push_subscriptions(user_id, endpoint unique, p256dh, auth, created_at)` with RLS for your own rows only.
- Settings → Notifications gets a push opt-in toggle (it subscribes with `VITE_VAPID_PUBLIC_KEY` and saves the subscription) and an opt-out (unsubscribes and deletes it).
- `api/push.js` exposes `POST /api/push/send`, called by a database webhook or by the server after `notify_user`. It uses `web-push` with `VAPID_PRIVATE_KEY` and drops subscriptions that return 404 or 410.
- The permission prompt only appears on a user gesture; remove the request on mount.
- **e2e on staging:** subscribe in Chromium; a notification row produces a push received by the service worker (checked through `self.registration.getNotifications`).

### Task 23: Referral emails through Resend, `api/send-email.js`
- Authenticated (Supabase JWT). Allowed templates: `referral_status` and `referral_reminder`.
- The server looks up the recipient from the referral id (the client never sends an email address) and respects email preferences (opt-out per type in Settings).
- Rate-limited through a database table.
- Reminder dedupe is stored in the `email_log` table (migration 70), not localStorage.
- **Test:** `tests/api/send-email.test.js` mocks Resend:
  - unauthenticated returns 401;
  - not part of the referral returns 403;
  - opted out returns 204 with no send;
  - otherwise it sends to the server-resolved address.
- Staging e2e sends to `delivered@resend.dev` only.

## Phase G: SEO, accessibility, verification

### Task 24: SEO and accessibility
- `HeadManager` per-route title, description, canonical and OG for every public route.
- `scripts/generate-sitemap.mjs` runs in `build`.
- Public profiles become indexable.
- axe check through Playwright (`@axe-core/playwright` is not added; the check runs a pinned axe build via `npx` only in the scratchpad, or a manual checklist) on 12 key pages, fixing contrast, labels and focus.
- Lighthouse (`npx lighthouse`) on Landing and Dashboard at 90 or more for phone and desktop.

### Task 25: Full verification and report
- Recheck every line of `docs/audit-2026-12/inventory.md`.
- Screenshots of every role at 390/768/1440 (Chromium and WebKit).
- The installed PWA in Chromium.
- All gates, plus e2e on staging.
- Report with before and after pairs, the change list, bugs fixed, untested items, the owner setup list, and deploy and rollback steps.

## Phase H: Chrome extension (after website and PWA)

### Task 26: Chrome extension
- Load `config.js` through the manifest.
- Add icons.
- Escape scraped text (replace `innerHTML` with `textContent` builders).
- Point it at the configured Supabase URL.
- Manual load-unpacked test in Chromium through Playwright's persistent context.
