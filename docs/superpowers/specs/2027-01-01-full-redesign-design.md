# DirectRefer full redesign: plan (Phase 2)

Date: 1 January 2027. Branch: `redesign-2027`, made from the live site (`main`). Status: approved by the owner on 1 January 2027 and built on this branch. Not committed, not pushed, not live.

> **Update, 1 January 2027: premium direction.** The owner asked for a premium, minimal and fast look on the whole website, with the landing page and dashboard previewed first. Where this note and the sections below differ, this note wins.
>
> - **Previews:** `prototypes/redesign-2027/landing-d.html` and `dashboard.html`, both built by `build.mjs` and sharing `premium.css`. Pictures: `C:\Users\ayush\Documents\DirectRefer-audits\redesign-2027-01-01\premium\`. Designs A, B and C are kept for reference.
> - **Font:** one family, Hanken Grotesk, for everything including numbers. It has an open licence and is stored on our own site as one 36 KB file. General Sans, Satoshi and Clash Grotesk are dropped because the repository is public and their licences limit sharing the font files.
> - **Surfaces:** white panels with a fine `#E7E9EF` border and a very soft shadow, 12 px corners, on white or `#F7F8FA`. Blue only on the main button, the stage track, the current menu icon and focus rings.
> - **Hero:** headline and company search, then a picture of the real dashboard. At build time the picture is taken from the finished dashboard with sample data.
> - **Stage names:** the landing page uses the same five words as the app: Sent, In review, Accepted, Referred, Applied.
> - **Dashboard:** next step first with its stage track, then referrals, people to ask and jobs, with setup and saved people at the side. Loading, empty and error versions are part of the preview.
> - **Motion:** 120 to 220 ms, a short fade between pages, all off when the visitor asks for reduced motion.

## 1. What we are doing and why

The owner wants a completely new look and layout for every page, from the landing page to the last admin page. Two earlier attempts were rejected because they recoloured the old pages and still "looked like the old one". So this time every page gets a new layout, built on one new design system.

Style: minimal, modern, professional. References, for ideas only: linear.app (spacing and hierarchy), stripe.com (landing page structure), wellfound.com (job browsing).

### Goals
- One look on every page. Light theme only.
- White and grey surfaces with blue `#2642F5` as the only accent.
- The current logo stays.
- Works on phone, tablet and desktop. Meets WCAG 2.2 AA.
- Every feature, text, URL, SEO tag, tracker and backend call keeps working.

### Not in this project
- No new features and no database changes.
- No dark theme.
- Pages that are switched off stay off (Job alerts, Activity, Member analytics, Admin incentives, screening queue, scoring, acquisition, analytics).
- Dead pages in the code are not deleted without asking.
- astryx is not used. The site stays on shadcn/ui and Tailwind.
- Nothing is published through 21st.dev. It is used only as a source of component ideas, restyled to match.

### What would make this a failure
- A page that still has its old layout with new colours.
- A broken sign-in, a broken request form or a changed URL.
- Invented numbers, testimonials or company logos.
- Heavy gradients, clutter, or a generic template look.

## 2. Approaches considered

1. **New design system, then rebuild each page's layout (chosen).** New tokens, new shared parts, then every page rebuilt in order. Old style files are removed at the end. Costs the most work, but it is the only one that gives a truly new site.
2. **Recolour the shared styles.** Fast, but this is what was rejected twice.
3. **Build a second app beside the old one and switch over.** Clean, but it risks URLs, sign-in and the backend connections, and doubles the testing.

The owner chose a fresh start on a new branch, which is approach 1.

## 3. Sitemap

All URLs stay exactly as they are today.

**Public**
- `/` Landing
- `/about`, `/contact`, `/help`
- `/referral-jobs`
- `/guides`, `/guides/:topic`
- `/for/freshers`, `/for/mba-students`, `/for/career-switchers`, `/for/experienced`
- `/referral`, `/referral/:company`, `/referral/:company/:role`, `/referral/:company/:role/:location`
- `/jobs/:id` (public job page when signed out)
- `/professionals/:id`, `/job-seekers/:id`, `/company/:id` (public profiles)
- `/privacy`, `/terms`, `/cookies`

**Sign-in**
- `/login` (sign in and sign up), `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`

**Member** (`/app/...`)
- `dashboard`, `profile`
- Get a referral: `professionals`, `referrals`, `companies`, `browse-jobs`, `applications`, `bookmarks`, `screening/:jobId`, `screening-results/:jobId`
- Give a referral: `requests`, `talent`, `top-referrers`
- `messages`, `notifications`, `settings`, `help`

**Recruiter** (`/recruiter/...`)
- `dashboard`, `profile`, `jobs`, `talent`, `screening`, `screening/:jobId`, `screening/analytics`, `analytics`, `messages`, `notifications`, `settings`, `help`

**Admin** (`/admin/...`)
- `overview`, `users`, `users/:id`, `approvals`, `moderation`, `referrals`, `visitors`, `growth`, `time-spent`, `outreach`, `audit-log`, `settings`, `profile`, `messages`, `notifications`, `help`

**System**
- 404, 403, 500, offline page, maintenance screen, accept-terms screen, loading screen.

## 4. User flows

1. **Get a referral.** Landing → search a company → sign up → verify email → welcome panel fills the profile → Find professionals → open a person → request form (resume, note, job link or Job ID) → My requests shows the step → messages once accepted → mark as applied.
2. **Give a referral.** Sign up → switch on referring (company and job title) → Requests to me → read resume and note → accept, or decline with a reason → mark as referred.
3. **Recruiter.** Sign up → company profile → post a job with screening questions → candidates and screening → message.
4. **Admin.** Overview → approvals and moderation → users and user edit → referrals, visitors and growth numbers.

The steps of each flow do not change. Only how each screen looks and is laid out changes.

## 5. Design system

### Colour
| Use | Value |
|---|---|
| Page | `#FFFFFF` |
| Grey surface | `#F7F8FA` |
| Deeper grey (tags, avatars) | `#EEF0F4` |
| Lines | `#EBEDF1`, stronger `#CDD0DA` |
| Field edge | `#858A9C` |
| Text | `#090C25` (the navy from the logo) |
| Second text | `#262A42` |
| Quiet text | `#5A5F73` |
| **Accent** | `#2642F5`, hover `#1B33CF`, pressed `#1527A3`, soft `#F2F4FF` |

Status colours are not accents and are used only on status pills and form messages: green `#0E6B43`, amber `#875100`, red `#B4251D`, each with a soft background. This is my call. Without them "accepted", "closing soon" and "error" would all look the same.

### Type
- **General Sans** for everything (headings and text in the lighter 400 and 500 weights, nothing bold). It is free for commercial use and will be stored on our own site, not loaded from another company.
- **Geist Mono** only for number columns in tables, because General Sans numbers do not line up in columns.
- The six fonts loaded today go down to these two.
- Scale, app pages: 13, 14, 16, 20, 25, 31 px. Landing and public pages add 48 and 72 px headings.
- Sentence case everywhere. No all-capital labels.

### Spacing, shape and depth
- Spacing steps: 4, 8, 12, 16, 24, 40, 64, 96, 144 px.
- Corners: 10 px for buttons and fields, 16 px for panels, 28 px for the soft grey areas that samples and closing actions rest on, fully round for tags and the top menu.
- Shadows: two only, both very soft. Panels have no outline; they sit on a soft grey area instead.
- Lines do most of the separating. No gradients, glows or glass.

### Icons
- Lucide (already in the site), one size (18 px) and one line weight.

### Motion
- 120 ms for hover and press, 220 ms for panels opening. Only movement and fade.
- No entrance animation on scroll.
- Everything respects the "reduce motion" setting.

### Shared parts (built once, used everywhere)
Button (primary, quiet, danger), link, text field, text area, select, checkbox, switch, search field, tabs, segmented switch, status pill, tag, avatar, company logo, list row, data table, panel, side panel, pop-up, confirm box, menu, toast, page header, empty state, loading skeleton, error state, success state, step track (the five referral steps), pagination, form section.

Every control gets hover, focus, pressed, disabled and loading states. Every list page gets loading, empty and error states.

## 6. Page frames

Four frames cover the whole site.

**A. Public frame.** Rounded floating top menu (logo, Find professionals, Referral jobs, How it works, Why trust it, Guides, Sign in, Create free account). Footer with link columns for every public page, then one line with the operator and support email. On phones the links fold into a Menu button.

**B. Sign-in frame.** One centred column, logo on top, form in the middle, no side picture. Small links to terms and privacy below.

**C. App frame.** Desktop: a slim left menu with two named groups, "Get a referral" and "Give a referral", then Messages, Notifications, Settings and Help at the bottom. A thin top strip holds the page title, quick search and the account menu. Phone: a bottom bar with five items and a "More" sheet. Recruiters get the same frame with their own menu.

**D. Admin frame.** Same as the app frame, with the admin menu and a clear "Admin" mark so it is never confused with the member view.

## 7. Layout for every page

### Public
| Page | Layout |
|---|---|
| Landing | Preview built, see section 8. |
| About | A large opening sentence, then the story as full-width rows with a title on the left and text on the right. Ends with the two landing actions. |
| Contact | Two columns: contact form on the left, support email and reply times on the right. |
| Help (public and in-app) | Search field on top, questions grouped as open-and-close rows, contact form at the foot. |
| Referral jobs | Wellfound-style browsing: filters in a left column (a sheet on phones), job rows on the right with company logo, role, place and one action. |
| Guides list | A lead guide set large, the rest as a two-column list of titles with one line each. |
| Guide topic | Reading layout: narrow text column, contents list on the side on desktop. |
| Audience pages (4) | Shared layout: heading and action, the three steps for that audience, questions, closing action. |
| Company referral pages | Company logo and name on top, who can refer there, open roles, questions, related companies and roles as link lists (kept for SEO). |
| Public job | Role, company and place on top with one action, then the description in a reading column, facts in a side column. |
| Public profiles (3) | Header with photo or logo, name, role and status tags. Below, sections as rows: about, experience, skills. One fixed action: Ask for a referral or Sign in to view. |
| Privacy, Terms, Cookies | Reading layout with a contents list on the side and the last-updated date on top. |

### Sign-in
| Page | Layout |
|---|---|
| Login and sign-up | Frame B. Google and LinkedIn buttons first, then email and password. A switch between Sign in and Create account. The sign-in logic is not touched. |
| Forgot password | Frame B. One field, one button, then a "check your email" state. |
| Reset password | Frame B. Two fields with the password rules shown as a checklist. |
| Verify email | Frame B. Message, resend button, change-email link. |
| Sign-in return page | Frame B with a loading state and an error state. |

### Member
| Page | Layout |
|---|---|
| Dashboard | Top: the one next thing to do. Then two columns: my requests in progress, requests waiting for me. Profile checklist on the side until it is complete. |
| Profile | One column of sections (about, experience, education, skills, resume, referring) with a small sticky section list on the left. Each section edits in place. Smart Fill and import sit in the header. |
| Find professionals | Search and filters on top, results as rows or cards (the List and Cards switch stays). Clicking a person opens a side panel on desktop and a full sheet on phones. |
| Request form | A side panel with three short parts: the job, your resume, your note. Draft saving and the last-active warning stay. |
| My requests / Requests to me | List on the left with status pills, the chosen request on the right with the five-step track and the next action. On phones the list opens the detail as a new screen. |
| Top referrers | A ranked list with the first three set larger. No invented numbers. |
| Companies | Logo grid with search, each company opening its people. The "ask for a referrer here" action stays. |
| Candidates | Same pattern as Find professionals, from the referrer's side. |
| Browse jobs | Same pattern as Referral jobs, inside the app frame, with match score. |
| Job detail | Same layout as the public job page, with apply and save actions. |
| Applications | Table on desktop, cards on phones, with status pills. |
| Screening (answer) | One question per step with a progress line. |
| Screening results | Score summary on top, answers as rows. |
| Bookmarks | Simple list with remove action and an empty state. |
| Messages | Conversations on the left, chat on the right, details in a third column on wide screens. On phones one column at a time. |
| Notifications | One list grouped by day, with unread marks and a "mark all read" action. |
| Settings | Section list on the left (Workspace, Notifications, Privacy, Security), one narrow form column on the right. |

### Recruiter
| Page | Layout |
|---|---|
| Dashboard | Open jobs and new applicants first, then recent activity. |
| Company profile | Same pattern as the member profile, with logo, team and company import. |
| Jobs | Table of jobs with status. Add and edit open in a side panel. |
| Candidates | Same as the member Candidates page. |
| Screening | Job list on the left, applicants and answers on the right. |
| Screening analytics, Job analytics | A row of key numbers, then charts in a two-column grid. Real data only. |

### Admin
| Page | Layout |
|---|---|
| Overview | Key numbers on top, things needing action next, then recent events. |
| Users | Search, filters and a table. Row click opens the user. |
| Edit user | The full profile editor in sections, with a sticky save bar. |
| Approvals, Moderation | A queue on the left, the item on the right with approve and reject. |
| Referrals, Audit log | Filterable tables. |
| Visitors, Growth, Time spent | Key numbers and charts. |
| Outreach | Email list and preview side by side. |
| Settings | Same pattern as member settings. |

### System
Each is a centred message with the logo, one sentence saying what happened and one action: 404, 403, 500, offline, maintenance, accept terms, loading.

### Pop-ups and bars
All rebuilt on the shared side panel, pop-up and confirm box: request form, request detail, person panel, card deck, decline box, confirm box, share sheet, resume preview, Smart Fill, welcome panel, start referring, verification card, company import, company team, job edit, report and block menu, quick search, cookie banner, install prompt, session timeout, update prompt, "view as" banner.

## 8. Landing page preview

Built as a stand-alone sample page, not part of the site code: `prototypes/redesign-2027/landing.html`.

Screenshots of the current, calmer version: `C:\Users\ayush\Documents\DirectRefer-audits\redesign-2027-01-01\v2-calm\` (desktop, tablet and phone; a "top" and a "full" picture of each). The first version is one folder up, for comparison.

Order of the page:
1. Floating top menu.
2. Headline, one sentence, the company search, and beside it one sample referral request followed through its five steps.
3. Three steps, each with a sample screen: find, ask, track.
4. "One free account, both sides": a switch between Get a referral, Give a referral and For recruiters.
5. The four rules that keep both sides safe.
6. Why not just use LinkedIn (comparison table).
7. Questions.
8. A soft grey closing area with the two actions. There is no dark section anywhere on the page.
9. Footer.

Notes on the preview:
- All text is the text on the live site today, with three changes: the hero sentence is shorter, "Get started" became "Create free account", and "Light and dark mode" was removed because the site will be light only.
- The sample screens are marked "Sample content". Before launch they are replaced by real screenshots of the rebuilt pages.
- No numbers, testimonials or company logos are shown, because there are none we can honestly show.

## 9. Build order (Phase 3, after approval)

1. **Foundation.** New tokens, fonts and base styles. The whole site turns light at once, so there is never a mix of dark and light.
2. **Shared parts.** The list in section 5, built in `src/components/ds`, with tests.
3. **Frames.** Public, sign-in, app, admin.
4. **Landing page.**
5. **Main flow.** Login and the other sign-in pages, welcome panel, profile, Find professionals, request form, My requests, Requests to me, Messages, Notifications.
6. **Rest of member pages.**
7. **Public pages.**
8. **Recruiter pages.**
9. **Admin pages.**
10. **System pages, pop-ups and bars.**
11. **Clean-up.** Remove old style files and unused fonts, with the owner's yes. Then unslop, code-simplifier and code-review passes.

After each step: build, lint, tests, then every changed page opened in a browser at phone, tablet and desktop size, and screenshots sent to the owner.

Rules during the build:
- Work stays on `redesign-2027`. No push and no deploy without the owner's yes.
- Sign-in logic, data calls, routes, SEO tags and the visitor tracker are not changed.
- No database change.

## 10. Checks (Phase 4)

- `npm run build`, `npx eslint src --quiet`, `npm test`.
- Every page opened at 390, 820 and 1440 px wide.
- Keyboard-only pass and contrast check on every frame.
- The simulated-admin check before any deploy.
- A page-by-page checklist handed to the owner, with anything still pending.

## 11. Admin checklist for the owner

I cannot open admin pages, so please check each of these after the admin step. For every page: it loads, nothing overlaps, it works on your phone, and the actions below still work.

- [ ] Overview: numbers show, links go to the right pages.
- [ ] Users: search, filters, open a user.
- [ ] Edit user: change a field, save, see it saved.
- [ ] Approvals: approve one, reject one.
- [ ] Moderation: open a report, take an action.
- [ ] Referrals: table loads, filters work.
- [ ] Visitors: numbers and chart show.
- [ ] Growth: numbers and chart show.
- [ ] Time spent: table shows.
- [ ] Outreach: list and preview show. Do not send unless you mean to.
- [ ] Audit log: rows show, filter works.
- [ ] Settings: each switch saves.
- [ ] Admin profile, messages, notifications and help open.
- [ ] "View as" mode: switch to a member view and back. The banner shows and stops correctly.

## 12. Open points for the owner

1. Are green, amber and red allowed for status pills and form messages only?
2. Is the text change on the landing page fine (section 8)?
3. At clean-up, may I remove the old style files and the four unused fonts? Dead pages stay unless you say otherwise.
