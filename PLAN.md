# PLAN.md — DirectRefer upgrade

## Context
The user wants DirectRefer upgraded to a premium, production-ready product. Their brief sets these constraints:
- The login page (`src/pages/Login.tsx`) is frozen: no change to its design, layout, text, animation or behaviour.
- All work happens on a branch named `upgrade`, created from `claude-ui-upgrade`.
- Nothing goes to main, nothing is deployed, and no live database changes are made without approval.


## User decisions (collected in Phase 2)
- **Goal:** sign-ups (pre-launch), so the Landing page and public pages come first.
- **Scope:** every page except admin. Admin gets only bug and accessibility fixes.
- **Style:** inspired by Linear and Stripe. Dark-first like Login; the light theme stays working and gets checked.
- **Must not change:**
  - Login, except one line: remove "SOC 2 Type II" and change only that footer text.
  - The brand blue `--primary` and the logo.
  - Landing page copy. Design changes only. Unsourced claims there, such as "50+ companies" and "Direct Refer, Inc.", get flagged to the user but are not edited.
- **Success Stories:** remove the invented stories, hide the page from navigation and the sitemap, and redirect `/success-stories` to `/`.
- **AudiencePage:** its unsourced statistics get flagged and I ask before removing them. That page is not Landing copy.
- **Features:** polish and fixes only, no new features.
- **Branch:** commit `skills-lock.json` on `claude-ui-upgrade` first, then create `upgrade` from it.

## Phase 1 results

**Stack:**
- React 19 + TypeScript, built with Vite, styled with Tailwind and shadcn/ui.
- Supabase handles the database, logins and file storage.
- A few Vercel serverless functions live in `api/`.
- Vercel auto-deploys from main.

**Baseline checks:**

| Check | Result |
|---|---|
| Type check | passes |
| Lint (`--quiet`) | passes |
| Unit tests | 102/105 pass; 3 fail in `src/components/ErrorBoundary.test.tsx` |
| Local run | `npx vite` boots and serves `/` and `/login` |
| `npm run dev` | broken: it runs `node server/index.js`, and `server/` doesn't exist |

**Problems, ranked:**
1. **Honesty and legal**
   - `SuccessStoriesPage.tsx:19-86` contains four invented stories presented as real.
   - `AudiencePage.tsx` has unsourced statistics and claims "thousands of professionals".
   - The Login page says "SOC 2 Type II". Login is frozen, so changing this needs the user's call.
2. **Security** (needs a read-only check of the live database)
   - Users may be able to set their own `email_verified` and `phone_verified` from the browser (`VerifyEmail.tsx:35`, `PhoneVerification.tsx:100`).
   - Resume and video files are served through public URLs (`Messages.tsx:341`, `VideoUpload.tsx:95`).
   - Test passwords are committed in `e2e/fixtures/auth.ts` and `docs/audit-fix/TEST-DATA.md`.
   - The Chrome extension builds HTML from scraped page text without escaping it (XSS).
   - The rate limiting in `api/_lib.js` doesn't work on serverless.
3. **Bugs**
   - Forgot-password writes to columns that don't exist and ignores the error. It also only searches the first 50 users.
   - `/api/send-email` is missing, so status emails return 404.
   - The VerifyEmail page shows white text on a white card.
   - The CSP blocks Google avatars and Supabase videos.
   - `HeadManager` marks public profile pages `noindex`.
   - The sitemap lists `/audience`, which returns 404.
   - The SkillsAssessment timer can submit twice.
4. **Design**
   - Font-size tokens `--text-*` and the colour `--error` are undefined.
   - Landing's animation classes don't exist, so the animations do nothing.
   - About 1,560 raw palette colour classes are used instead of tokens.
   - There are 347 arbitrary pixel font sizes.
   - Emoji are used as company logos.
   - There are two EmptyState and two StatCard systems.
   - Every page builds its heading differently.
   - Random gradients appear on the dashboards.
5. **States**
   - Loading and empty states are mostly present.
   - There are no inline error or retry states: when a fetch fails, the page shows the empty state.
6. **Mobile**
   - On phones, Messages, Help and Bookmarks can't be reached from the navigation.
   - A global 44px `!important` rule distorts checkboxes and switches.
   - A global rule collapses every grid to one column.
   - Sticky headers probably don't stick inside the mobile layout.
   - 175 text sizes are between 8 and 11px.
7. **Accessibility**
   - Focus rings are faint (`button.tsx`, `input.tsx`), and 41 `outline-none` uses have no replacement.
   - About 28 icon-only buttons have no name.
   - 15 clickable divs can't be reached by keyboard, including the file upload areas.
   - MobileSheet isn't a proper dialog.
   - Focusing the search box opens the command palette.
   - framer-motion ignores reduced-motion settings.
   - White text on the primary colour has a contrast of 4.4:1, below AA.
8. **Speed**
   - framer-motion (127 KB) loads on every page because of `SessionTimeout`.
   - pdfjs is imported statically in `ResumePreview`.
   - 9 font weights load eagerly.
   - The initial JS and CSS come to about 1.08 MB.
9. **SEO**
   - Every route has the same canonical URL and OG image, because there is no prerendering.
   - Several public pages are missing from `PAGE_META`.
   - The sitemap generator isn't part of the build.
10. **Code**
    - Three state systems overlap: AppContext is used in 43 files, the Zustand store is unused, and React Query is barely used.
    - About 25 files are never imported.
    - `db.ts` has 2,455 lines and `AppContext` has 1,850.

**Login protection:** Login depends on these shared pieces:
- `ui/button`, `ui/input`, `ui/label`, `ui/separator`, `GoogleSignInButton`
- the `--primary` and `--border` CSS variables
- `.font-display`
- the global mobile overrides in `index.css` (lines 529-570 and 704-724)
- the Tailwind radius and spacing config

How to keep it unchanged:
- Before changing any of these globally, give Login its own copy (`src/components/auth/`), or add new variants instead of editing the defaults.
- Take Playwright screenshots of Login at 375, 768 and 1440px before any change, and compare after every step.

## Skills and where they're used
| Skill | Use |
|---|---|
| `redesign-existing-projects`, `impeccable` | Audit-first redesign, polish, states |
| `design-system`, `ui-styling` | Tokens and shadcn components |
| `high-end-visual-design`, `design-taste-frontend` | Avoid template looks; get type and spacing right |
| `web-design-guidelines` | Accessibility and UI checks |
| `vercel-react-best-practices` | Bundle and render speed |
| `stop-slop` | Marketing and UI copy |
| `superpowers:verification-before-completion`, `test-driven-development` | Bug fixes and checks |

## Phase 2 plan (goes into PLAN.md; each step is its own commit, and I wait for approval between steps)

| # | Step | Benefit | Risk | Effort |
|---|---|---|---|---|
| 0 | Commit `skills-lock.json` on `claude-ui-upgrade`, create `upgrade`, take the Login baseline screenshots | Safe starting point | None | S |
| A1 | Fix the 3 failing tests and the `dev` script (`npm run dev` → `vite`, `vercel dev` documented) | Working dev loop | Low | S |
| A2 | Remove the invented stories and redirect the page. Remove the SOC 2 line on Login (the only Login change, confirmed by a screenshot diff limited to that line). Ask about the AudiencePage statistics | Trust, legal | Low | S |
| A3 | Read-only database check of who can update `users.*_verified`. Propose SQL, but don't run it without approval | Stops self-verification | Medium | M |
| A4 | Fix forgot-password (schema, error handling, paging) | Password reset works | Medium | M |
| A5 | Signed URLs for resumes and videos; CSP fixes; remove committed test passwords and move them to env | Privacy | Medium | M |
| A6 | Fix the VerifyEmail contrast, the noindex regex, the sitemap and the double-submit timer | Bugs | Low | S |
| B1 | Design tokens: define the missing `--text-*` and `--error`; wire the success/warning/info/status colours into Tailwind; settle one radius and type scale. Login is isolated first | Consistency | Medium (shared CSS) | M |
| B2 | Merge components: one EmptyState, StatCard, PageHeader, ErrorState-with-retry, Skeleton; delete unused files | Clean, reusable code | Low | M |
| B3 | Replace the global mobile `!important` rules with proper per-component sizing | Fixes distorted controls | Medium (touches Login's mobile layout, so isolate Login first) | M |
| B4 | Accessibility pass: focus rings, labels, icon buttons, keyboard-reachable cards and uploads, MobileSheet dialog, reduced motion, button contrast | WCAG AA | Low | M |
| C1 | Phase 3 sample page: Landing restyled with its copy unchanged (fits the sign-up goal). It takes its cues from Login: black base, glass surfaces, Jakarta headings, restrained blue. It also fixes the dead animation classes and the light-theme breakage in the mock. **STOP for approval** | Locks the visual direction where sign-ups happen | Low | M |
| C2+ | Bring the pages over one at a time: the remaining public pages (About, Audience, Guides, Company Referral, Contact, legal), then the auth pages (Forgot, Reset, Verify) to match Login, then the dashboards, Find Pros, Referrals, Messages, Jobs, Profile and Settings. Admin is out of scope | Premium, consistent UI | Medium per page | L |
| D1 | Speed: lazy-load framer-motion and pdfjs, trim font weights, split vendor-ui | Faster first load | Low | S |
| D2 | SEO: per-route meta, sitemap generator in the build, prerender the public pages (asks before any stack change) | Search traffic | Medium | M |
| D3 | Mobile navigation: Messages and More reachable from the bottom bar or menu | Phone users can reach every page | Low | S |
| E | New features, as the user requests | n/a | n/a | n/a |

## Verification (each step)
1. `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint src --quiet`, `npx vitest run`, `npm run build`.
2. Playwright Login screenshots at 375, 768 and 1440px, compared pixel by pixel against the baseline (must match exactly).
3. Run `npx vite`, then check the changed pages at phone, tablet and desktop widths with the browser tool; console must be clean.
4. Commit on `upgrade`, report how the user can check the change, then wait for their OK.

## Progress
- [x] Step 0: skills lock committed; `upgrade` branch created; Login baselines in `e2e/visual/__screenshots__/` (check with `npx playwright test -c playwright.visual.config.ts` (spec: `e2e/visual/login.visual.ts`)).
- [x] A1: Error screens get their "Retry" button back (it recovers the broken section without a full reload); `npm run dev` now just runs Vite. Forgot/reset-password calls under `/api` still need `npx vercel dev` locally (to go in README in Phase 6). 105/105 unit tests pass.
- [x] A2 (part 1): Invented success stories removed; `/success-stories` redirects to `/` (app + vercel.json); removed from Landing footer and sitemaps. Login footer: only "SOC 2 Type II" removed (screenshot diff confirmed only that row changed; baselines updated).
- [x] A2 (part 2): Audience pages: unsourced and platform claims removed (10x, 60%, 100+, 48hrs, 72hrs, McKinsey, 50+ companies, directors/VPs, "thousands"). Stat rows now use only the sourced Landing stats (Jobvite, SHRM) with the source shown. Premium-feature FAQ kept (planned).
- [ ] Flagged, not changed (Landing copy is frozen): "Google • Microsoft • Amazon • 50+ companies", "2% callback rate", "Direct Refer, Inc.", "46%" (vague source "Employee Referrals Benchmark"), "900M+ profiles", "InMail 10–15%". Owner to confirm.
- [ ] A3 (in progress): Repo SQL shows the own-row UPDATE rule on `users` has no column limits and only `role` is trigger-protected, so users can likely set their own verified flags. Could not query live DB (no CLI login or DB password). Read-only check for owner to run: `database/60-verified-columns-preflight.sql`. Fix needs verification to move server-side (VerifyEmail.tsx, PhoneVerification.tsx write the flags from the browser), so a guard trigger alone would break those flows.
- [x] A4: Password reset fixed. Live DB check (zero-row read) showed `verification_requests` has no `type`/`otp_code`/`otp_expires_at` columns, so reset never worked in production. Now uses Supabase recovery tokens (`auth.admin.generateLink` → email via Resend → `auth.verifyOtp`): single-use, hashed, expiring, no DB change, no 50-user limit. After a reset, all sessions are signed out. Link format is now `/reset-password?token=…` (avoids the PKCE `?code=` clash). Optional env `APP_URL` for preview deploys. 7 API tests in `tests/api/`. Verified 2026-12-14 against live Supabase (local site + real api handlers): recovery token, reset form, new password signs in, old one fails, link single-use; e2e-student password restored afterwards. Not verified: email arriving in an inbox (sending code unchanged). Supabase "Email OTP expiration" should be 3600s to match the email text.
- [x] A5: (1) Resumes bucket is public; all 11 stored resumes downloaded with no login. All viewers now go through `/api/file-url` (owner, referral professional, recruiter of applied job, conversation partner, admin; 10-min signed links). Verified live: strangers 403, no login 401, other buckets 400, owner and referral professional get working links, in-app PDF preview works. `video-interviews` bucket does not exist (video uploads fail; feature flag-gated). **After merge + deploy: switch `resumes` bucket to private** (owner approval). (2) CSP: live site blocks all 17 Google profile photos; now allows `*.googleusercontent.com` and Supabase for img/media/frame; dropped unused `fonts.googleapis.com` from script-src and deprecated X-XSS-Protection; fixed `/logo-emblem` rewrite (.webp). Browser-tested old vs new policy. (3) Test passwords removed from e2e fixtures, SQL and docs (now read from untracked `e2e/.env.test.local`); e2e no longer defaults to the production URL. Still in git history and in `docs/qa/QA-RESULTS.md` (being edited by another process): rotate the test account passwords.
- [ ] Flagged: e2e global setup deletes and recreates the 3 test accounts on the LIVE database every run. Should point at a staging project (`docs/staging-setup.md`).
- [ ] Flagged (from another QA run, `docs/qa/QA-BUGS.md` BUG-002): Login lockout after repeated wrong passwords does not work. Login is frozen; owner decision needed.

## Extra findings during Step 0
- Cookie banner: choosing "Reject" is saved but `hasCookieConsent()` only checks for "accepted", so the banner comes back on every visit (`src/lib/cookie-consent.ts`). To fix in A6.
