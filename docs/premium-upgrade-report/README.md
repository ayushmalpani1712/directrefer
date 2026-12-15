# DirectRefer premium upgrade: report

Branch `premium`, 2026-12-15. Nothing has been deployed to production and no live database change has been made.

## 1. Where things stand

| Phase | Tasks | Status |
|---|---|---|
| A. Foundation: design tokens, shared components, app frame | 1–3 | Done |
| B. Correctness: referral state machine, saves, duplicate sends, session timeout | 4–7 | Done |
| C. Speed: bundle and data loading | 8–9 | Done |
| D. Database: staging, security migrations, referral RPC, read-only "act as user" | 10–13 | **Blocked: no staging project yet** |
| E. Pages: dashboards, referral timeline, search, profiles, public pages, admin | 14–19 | Done |
| F. PWA, push and email | 20–23 | Done in code; push and email need keys and migrations 69 and 70 |
| G. SEO, accessibility, verification | 24–25 | Done (this report) |
| H. Chrome extension | 26 | Done; not yet tried on the real LinkedIn or Naukri |

**Most important:** the security holes found in the audit are still open in production. The worst is critical item 1: anyone can make themselves an admin at signup. All of them are database fixes (migrations 64–66), which you asked to go through staging first. Creating the staging project is the first thing to do (section 7).

## 2. Before and after

Same account, same data. "Before" is the `main` branch on 2026-12-14; "after" is `premium`.

| Page | Before | After |
|---|---|---|
| Home (phone) | ![](screenshots/before-public-home-phone.png) | ![](screenshots/after-public-home-phone.png) |
| About (phone) | ![](screenshots/before-public-about-phone.png) | ![](screenshots/after-public-about-phone.png) |
| Job seeker dashboard (phone) | ![](screenshots/before-student-job-seeker_dashboard-phone.png) | ![](screenshots/after-student-job-seeker_dashboard-phone.png) |
| Professional dashboard (phone) | ![](screenshots/before-professional-professional_dashboard-phone.png) | ![](screenshots/after-professional-professional_dashboard-phone.png) |
| Recruiter dashboard (phone) | ![](screenshots/before-recruiter-recruiter_dashboard-phone.png) | ![](screenshots/after-recruiter-recruiter_dashboard-phone.png) |
| My referrals (desktop) | ![](screenshots/before-student-job-seeker_referrals-desktop.png) | ![](screenshots/after-student-job-seeker_referrals-desktop.png) |
| Referral inbox (desktop) | ![](screenshots/before-professional-professional_referrals-desktop.png) | ![](screenshots/after-professional-professional_referrals-desktop.png) |
| Messages (phone) | ![](screenshots/before-student-job-seeker_messages-phone.png) | ![](screenshots/after-student-job-seeker_messages-phone.png) |

The full set covers every role and page at 390, 768 and 1440 px, in Chromium and WebKit (156 shots each). It's in the session scratchpad and isn't committed, because of its size.

## 3. What changed

- **Design system.** The colours, type and spacing come from the Login page. Shared components live in `src/components/ds`: Button, Modal, PageHeader, FilterBar, DataTable, StatusBadge, EmptyState, ErrorState, Skeleton and Surface. Every app page now has one `h1` in the same header style.
- **App look.** The site and installed app now default to a light theme taken from your UI kit: off-white page, white cards with thin grey borders, indigo buttons, green for verified states, and monospace numbers on dashboard stats. Only the style was used. The kit's made-up stats, company names and features DirectRefer doesn't have (escrow, ATS receipts, odds simulator) were left out. The login page is pinned to its existing dark look and is pixel-identical. People who switch to dark mode in the user menu keep it.
- **Kit polish.** Light theme uses the kit's corners (12px cards, 8px buttons and inputs). Numbers, percentages, counts and trust scores use JetBrains Mono. Filters and job editing open as a slide-over panel on desktop. Confirmations stay as dialogs.
- **Companies tab.** New, under More, for job seekers and professionals. It groups professionals who are open to referrals by company, using only real profile data.
- **Messages.** Fills the screen with list and chat side by side from 1024px wide, and one at a time below that. Fixed a live bug: on phones, Back reopened the same chat instead of showing the list.
- **Avatar fix.** The professional's own profile avatar was invisible in light mode (it was given a class name instead of a colour). It now falls back to its normal colour.
- **Login page.** Unchanged except for the two fixes you approved, "Encrypted connection" and an 8-character minimum for new passwords (existing shorter passwords still sign in). One more change: the "SOC 2 Type II" badge was removed, because it is an unverified claim (your answer 1). A pixel test (`npx playwright test -c playwright.visual.config.ts`) compares it at five sizes and passes.
  Shared changes that reach the login page without changing how it looks:
  - The page `<head>`: splash-screen links, a per-page title and description, and the canonical URL. The title is still "Sign In".
  - The service worker and its update prompt, the offline page, and the install prompt. The install prompt is shown only after sign-in.
  - A `data-route="login"` marker that pins the login colours to their old values.
  - Toasts (such as sign-in errors) now have a solid background.
  - The cookie banner, when shown on /login, is now opaque.
  - Sign-out also removes the device's push subscription.
- **Navigation.** Navigation now matches the user's role. The phone bottom bar includes Messages. The sidebar and top bar are cleaner.
- **Referrals.**
  - Every status change goes through one guarded state machine (`referralFlow.ts`, `transitionReferral`).
  - Saves are awaited and rolled back on failure, and are never sent twice.
  - Each referral opens to a timeline with the next step spelled out.
- **Dashboards.** There's one dashboard per role, built from real data, each with a setup checklist.
- **Search.** Filters live in the URL and every search page has counts and paging.
- **Admin.** There's one header on every admin screen, with tables and filters. The kill switches pause the app: a maintenance screen for everyone, plus pauses on requests, posting and messaging. The Overview funnel is fixed.
- **PWA.**
  - Offline page, and an update prompt with per-build caches.
  - Plain and maskable icons, plus splash screens for 10 iOS sizes.
  - Install prompt shown only after sign-in, with Safari steps on iOS.
  - The layout adjusts when the phone keyboard opens.
- **Push notifications.** Push is opt-in per device (Settings → Notifications) and sent by the server from a database webhook. Sign-out removes the device.
- **Email.** Referral status and reminder emails are sent by the server through Resend. Each email type respects the recipient's opt-out and is rate-limited and de-duplicated. `EMAIL_TEST_RECIPIENT` sends every email to one test inbox.
- **SEO.**
  - Every public page has its own title, description, canonical URL and OG tags.
  - App, auth and admin pages are `noindex`.
  - A sitemap of 76 URLs is built at build time.
  - Professional and company profiles are indexable. Job-seeker profiles are not (see rulings).
- **Accessibility.**
  - WCAG 2.1 AA contrast, using a darker blue for fills and a lighter one for text.
  - Avatar initials always readable.
  - Labelled icon buttons, no nested controls, and 44 px touch targets.
  - Visible focus on every tab stop.
- **Honesty.**
  - Removed invented claims: company names, "50+ companies", "Inc.", the 46% statistic, success stories, a SOC 2 claim and a 4.8 rating fallback.
  - On company pages, removed a 92% response rate, a 4.5 rating, a "41%" verification claim and placeholder company sizes.
  - On the job seeker's phone profile, removed a fake trust score (72).

## 4. Bugs fixed

From the 2026-12-14 audit (`docs/audit-2026-12/bugs.md`):

| # | Bug | Status |
|---|---|---|
| 1 | Requester RLS lets a student rewrite any column of their referral | **Open: needs migration 66 (staging)** |
| 2 | Screening results notified the recruiter instead of the candidate | Fixed (8efde9a) |
| 3 | Referral pipeline writes failed silently; rollbacks never ran | Fixed (566a6f8) |
| 4 | An idle tab signed the user out everywhere | Fixed (7b81667) |
| 5 | Advance skipped the state machine | Fixed (566a6f8, 8f5d92e) |
| 6 | Stale screens could revive cancelled referrals | Fixed in the app (8f5d92e); the database guard comes with migration 66 |
| 7 | Screening submit ignored errors and awarded trust before review | Fixed (8efde9a) |
| 8 | Any fetch error wiped the referral and conversation lists | Fixed (566a6f8) |
| 9 | Reminder-email dedupe never persisted | Fixed on the server (5d41b13); needs migration 70 |
| 10 | Two Settings sections falsely confirmed saves | Fixed (8efde9a) |
| 11 | Recruiter actions ignored errors | Fixed (8efde9a) |
| 12 | Profile array saves race each other | Partly fixed; not re-verified, so treat as open |
| 13 | Messages duplicate sends and phantom attachments | Fixed (8efde9a) |
| 14 | Referral Send could double-submit | Fixed (8efde9a) |
| 15 | The open thread kept counting as unread | Fixed (b2562d3) |
| 16 | Legacy reversed-pair conversations broke "start conversation" | Fixed in the app (b2562d3); a unique index on the pair is still advised |
| 17 | Browser notifications for your own actions | Fixed (browser notifications from realtime echoes removed) |
| 18 | Password minimums were inconsistent | Fixed: 8 everywhere for new passwords (85f46d1) |
| 19 | Cancel had no pending state | Fixed (8efde9a) |

Also fixed during the work:
- Dashboards were clipped on the right on phones.
- The admin Overview funnel was wrong.
- Analytics "Accepted referrals" showed a percentage, and its waiting and declined counts were always 0.
- Data Hub column sorting never sorted by the clicked column.
- Job pages always said "Active".
- A `<div>` was nested inside a `<p>` on the professional profile.
- User-supplied links could be `javascript:` URLs (security audit item 12, frontend part).
- Plain toasts, including "A new version is ready", had a transparent background, so their text sat on top of the page. Phone toasts now also clear the bottom navigation.
- The cookie banner let page text show through.
- From the final review:
  - A message that failed to save still looked sent. Now it's removed and your text comes back.
  - Signing out after 35 idle minutes turned push off for good. Now it comes back when the same person signs in again.
  - Pushes that arrived while the app was open showed nothing; Safari stops pushes for sites that do that.
  - The service worker could cache the app page in place of a missing image, and it stayed broken.
  - Two tabs could send the same email twice.
  - Test-inbox emails could block the real email later.
- Chrome extension:
  - It never loaded its config, so it couldn't reach the database.
  - It had no icons.
  - A company name from the job page could inject HTML into the panel.
  - Its "Join" button linked to a page that doesn't exist.

## 5. Tests and checks

| Check | Result |
|---|---|
| `npx tsc -p tsconfig.app.json --noEmit` | clean |
| `npx eslint src --quiet` | clean |
| `npx vitest run` | 64 files, 315 tests, all pass (124 at the start) |
| `npm run build` | passes; sitemap 76 URLs |
| Login pixel test, 5 sizes | 5/5 pass |
| PWA e2e (`npm run test:pwa`): offline, update prompt, install, push, media cache | 5/5 pass |
| axe WCAG 2.1 AA, 13 key pages × phone and desktop | clean except `/login` (below) |
| Keyboard focus, 4 pages, every tab stop | visible on every stop |
| Lighthouse, local production build | see below |
| Chrome extension e2e (`npx playwright test -c playwright.extension.config.ts`) | 3/3 pass |
| Screenshots: every role × 3 sizes, Chromium | 156; console errors only from the admin Settings column check (needs migration 62) |
| Screenshots: every role × 3 sizes, WebKit (Safari's engine) | 156; no console errors, no sideways scrolling |

Lighthouse scores depend heavily on how busy the machine is:

| Page | Phone | Desktop | Accessibility | Best practices | SEO |
|---|---|---|---|---|---|
| Home | 99 (quiet machine); 74–83 (busy) | 100 | 100 | 100 | 100 |
| Job seeker dashboard | 85 | 96 | 100 | 100 | 66 (intentional `noindex`) |

**Not tested, and why:**
- The e2e suites against a database (signup per role, the full referral pipeline, security) refuse to run against the live project, by design. They run on staging.
- Real push delivery to a phone needs VAPID keys on Vercel and the webhook. In tests, push was delivered through the browser's DevTools protocol instead.
- Real email needs a Resend key on Vercel.
- WebKit was tested with Playwright's Windows build, not a real iPhone. In that build one number from a dashboard card shows through the phone bottom bar; the page structure is correct and it doesn't happen in Chromium. Check the professional dashboard on a real iPhone.
- The Chrome extension was tested with a stub job page and a stub database. Load it unpacked and open one real LinkedIn job and one real Naukri job; their page markup changes often.
- The admin screens were checked by rewriting the test student's role in the browser. They need a real admin on staging.

## 6. Still open

**Blocked on staging (Tasks 10–13):**
- Security migrations for audit items 1–11: self-promotion to admin, everyone reading private user columns, resume link bypass, unchecked RPCs, suspensions not enforced, forgeable trust, screening and vouches, company takeover, privacy switches, and the readable audit trail.
- The referral RPC (bug 1 above).
- Read-only "act as user" for admins, checked on the server.

**Earlier gaps the redesign kept as they were** (from re-checking `docs/audit-2026-12/inventory.md`):
- Shared role-prefixed routes don't enforce their role (`App.tsx` 400–423), and the public `/help` route overrides the signed-in one.
- Privacy switches are stored in the browser only, and session "Revoke" only shows a toast. Both are labelled honestly but don't work.
- Recruiter pipeline stage changes aren't saved (`RecruiterJobs`).
- Screening review `:jobId` doesn't filter the list. Screening and job analytics aren't scoped to the recruiter's own jobs.
- Job Alerts saves only `remote_only`.
- JobDetail has no "Apply via DirectRefer" on phone.
- Messages has no copy-transcript on phone.
- Admin:
  - The Master User Editor saves only the role.
  - The Screening Queue track filter is never applied.
  - Acquisition sources aren't tracked.
  - Rate limits are stored but not enforced.
  - The Overview approval and screening counts use the reports count.
- JobSeekerPublic reads LinkedIn from `portfolio_url`.
- Unused API routes: `/api/me`, `jobs`, `referrals`, `admin`, `profile-draft`.

**Login lockout doesn't work (login bug, not fixed).** The page is meant to warn after failed attempts and lock an email for 15 minutes after 5 attempts. It never does, because it looks for error wording that the sign-in code has already rewritten. An earlier fix made it work. I reverted that fix, because it changes how the live login page behaves. To turn the lockout on, add `msg.includes('invalid email or password')` at `src/pages/Login.tsx:207` and un-skip `e2e/tests/login-lockout.spec.ts`. Note that the lockout is per browser, so it slows down casual guessing only. Supabase's own rate limits are the real protection.

**Small items from the final review, left for later:**
- The push click URL check accepts `//host`. Exploiting it needs the private push key.
- Access to legacy chat files is broader than it needs to be.
- A failed password update uses up the reset link.
- A server crash mid-send leaves that one email blocked.

**Accessibility misses on the frozen login page.** Four small grey labels (`text-slate-500`, contrast 4.16–4.41) and the Sign in button (4.39) fall just under the 4.5 target. Fixing them changes the login design, so it's your call.

## 7. What I need from you

1. **Create the staging Supabase project** (`docs/staging-setup.md`). Then put its keys in `.env.staging.local` and install the PostgreSQL client tools (`pg_dump`, `psql`).
2. **Supabase Auth**, on staging and then live:
   - Set the minimum password length to 8.
   - Add the staging site URL to the redirect URLs.
   - Change any test passwords that were ever shared.
3. **Storage:** make the `resumes` bucket private. Files are already served through `/api/file-url`.
4. **Vercel environment variables:**

   | Variable | Where |
   |---|---|
   | `VITE_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` address) | all |
   | `PUSH_WEBHOOK_SECRET` | all |
   | `RESEND_API_KEY`, `FROM_EMAIL` (a verified Resend domain), `SITE_URL` | all |
   | `EMAIL_TEST_RECIPIENT` | **Preview and staging only**, so no real user gets a test email |

   The push and email routes also use `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which the existing API routes already need. Check that they're set in every environment.

   Generate VAPID keys with `npx web-push generate-vapid-keys`.
5. **Supabase database webhook.** Set it on INSERT on `notifications`, to `POST https://<site>/api/push/send`, with the header `Authorization: Bearer <PUSH_WEBHOOK_SECRET>`.
6. **Migrations.** Apply 62, 63, 69 and 70 on staging and test. Then back up live and apply them there after your approval (section 8).
7. **Auth provider kill switches** (Google, LinkedIn, email). These are switched on and off in Supabase Auth; the admin switches are labelled "Not applied yet".
8. **Review the privacy policy's "regular security audits" line.** It should be true before launch.
9. **Chrome extension:** copy `chrome-extension/config.example.js` to `config.js` with the live Supabase URL and anon key, load it unpacked, and try one LinkedIn and one Naukri job. Publishing to the Chrome Web Store is separate and up to you.
10. **After deploying:** test real push once in desktop Chrome and on an Android phone, and send one email to `EMAIL_TEST_RECIPIENT`.

## 8. Deploy and rollback

The app code is safe to deploy before the migrations; features that need them stay off until applied:
- The targeted announcement option is disabled.
- Push shows an error when enabled.
- Email returns "unavailable".
- Kill switches still work in the app; migration 63 adds the database guard.

**Deploy**
1. Back up live: Supabase → Database → Backups, or `pg_dump -Fc` to `C:\Users\ayush\Backups\directrefer\`.
2. On staging, apply in order:
   - `database/62-announcement-target-role.sql`
   - `database/63-kill-switch-enforcement.sql`
   - `database/69-push-subscriptions.sql`
   - `database/70-email-log.sql`

   Run the e2e suites against staging (`npm run test:e2e` with `.env.staging.local`).
3. Push `premium` and open a pull request into `main`. Vercel builds a preview; check it on a phone and on desktop.
4. With your approval, apply the same four migrations on live, in the same order.
5. Merge the pull request. Vercel deploys `main` to production.
6. Smoke-test:
   - Sign in as each role and send a referral request.
   - Turn push on for one device.
   - Open `/sitemap.xml` and `/offline.html`.
   - Confirm the update prompt appears on the next deploy.

**Rollback**
- **App:** Vercel → Deployments → previous production deployment → "Instant Rollback", or `git revert` the merge commit and push. Service workers pick up the old build on their next update check, because each build has its own cache name.
- **Database:** run the files in `database/rollback/` in reverse order: 70, 69, 63, 62. Each removes only what its migration added. Rolling back 69 and 70 deletes push subscriptions and the email log.
- **Last resort:** restore the backup from step 1.

## 9. Decisions I made on your behalf

Every decision is listed in [rulings.md](rulings.md), with what it costs if wrong. The ones you're most likely to care about:

- **Features removed or reduced:**
  - The professional's "Share on LinkedIn" in the inbox. It posted "I've been referred by…" in the professional's own voice. The candidate's share button stays.
  - The onboarding overlay, replaced by a per-role checklist built from real profile data.
  - The Jobs "Delete" button, which only ever closed the job. It is now "Close", with "Reopen" added.
- **Notifications:** the app no longer asks for notification permission on load. Push is opt-in in Settings, as you asked.
- **Search:** job-seeker profiles stay `noindex` until the "Search engine indexing" switch is enforced on the server.
- **Company pages:** the SEO referral pages keep real company names, with a not-affiliated line and no logos.
- **Login page:** its colours are pinned so the new contrast tokens don't change it.
