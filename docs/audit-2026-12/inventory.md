# DirectRefer — Feature Inventory (branch `upgrade`, read-only audit 2026-12-14)
All paths are relative to `C:\Users\ayush\Downloads\Website`. Role names: frontend `student` = DB `job_seeker`. ⚠ marks a known gap or bug; the redesign should keep or fix each one deliberately.

## 1. Routes (src/App.tsx)
Guards:
- **PublicRoute:** signed-in users are redirected to `ROLE_ROUTE` (except `/login`).
- **RequireAuth:** no user → `/login`; email not verified → `/verify-email`.
- **RequireRole:** compares against the *effective* role (an admin viewing as another role counts as that role). A real admin (not viewing as anyone) passes every RequireRole. On failure it redirects to the user's own dashboard.
- **RoleUnavailable:** screen shown when the role can't be determined.

| Path | Component | Guard / roles |
|---|---|---|
| `/` | Landing | PublicRoute |
| `/login`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/verify-email` | Login, ForgotPassword, ResetPassword, AuthCallback, VerifyEmail | PublicRoute |
| `/privacy` `/terms` `/cookies` `/about` `/contact` `/help` `/referral-jobs` `/forbidden` `/server-error` | static pages, ReferralJobs | public, no guard |
| `/for/freshers` `/for/mba-students` `/for/career-switchers` `/for/experienced` | AudiencePage (`audience` prop) | public |
| `/guides`, `/guides/:topic` | GuidesPage | public |
| `/data-hub` | DataHub (all mock data) | public |
| `/success-stories[/:slug]` | redirect → `/` (also in vercel.json) | — |
| `/job-seekers/:id`, `/professionals/:id`, `/company/:id` | JobSeekerPublic, ProfessionalPublic, RecruiterPublic (uuid or slug) | public |
| `/jobs/:id` | JobDetail | RequireAuth only (any role) |
| `/referral[/:company[/:role[/:location]]]` | CompanyReferral (programmatic SEO) | public |
| `*` (public) | NotFound | — |
| `/dashboard` | DashboardRedirect → `ROLE_ROUTE` | Auth+AppShell |
| `/job-seeker` → `/job-seeker/dashboard` | StudentDashboard | student, admin |
| `/job-seeker/profile` | Profile → StudentProfile (chosen by URL prefix) | student, admin |
| `/job-seeker/applications` | Applications | student, admin |
| `/job-seeker/professionals` | FindProfessionals | student, admin |
| `/job-seeker/browse-jobs` | BrowseJobsView (from RecruiterJobs.tsx) | student, admin |
| `/job-seeker/request-referral[/:id]` | RequestReferral | student, admin |
| `/job-seeker/screening/:jobId` | ScreeningSubmit | student, admin |
| `/job-seeker/screening-results/:jobId` | ScreeningResults | student, admin |
| `/job-seeker/job-alerts` | JobAlerts | student, admin |
| `/job-seeker/referrals` | MyReferrals | student, admin |
| `/professional` → `/professional/dashboard` | ProfessionalDashboard | professional, admin |
| `/professional/profile` | ProfessionalProfile | professional, admin |
| `/professional/referrals` | ReferralInbox | professional, admin |
| `/professional/talent` | TalentSearch | professional, admin |
| `/professional/professionals` | FindProfessionals | professional, admin |
| `/professional/browse-jobs` | BrowseJobsView | professional, admin |
| `/recruiter` → `/recruiter/dashboard` | RecruiterDashboard | recruiter, admin |
| `/recruiter/profile` | RecruiterProfile | recruiter, admin |
| `/recruiter/jobs` | RecruiterJobs (RecruiterJobsManager for recruiter/admin) | recruiter, admin |
| `/recruiter/talent` | TalentSearch | recruiter, admin |
| `/recruiter/screening[/:jobId]` | RecruiterScreening | recruiter, admin |
| `/recruiter/screening/analytics` | ScreeningAnalytics | recruiter, admin |
| `/recruiter/analytics` | **JobAnalytics** (not Analytics) | recruiter, admin |
| `/admin` → `overview` | AdminShell + Outlet | admin only |
| `/admin/{overview,users,approvals,moderation,analytics,acquisition,settings,audit-log,referrals,incentives,screening,scoring}` | admin pages | admin |
| `/admin/{profile,messages,notifications,activity,help}` | Profile (StudentProfile), Messages, NotificationsPage, ActivityPage, Help | admin |
| `/messages` | MessagesRedirect → `ROLE_MESSAGES_ROUTE` | any authed |
| `/{job-seeker,professional,recruiter}/messages` | Messages | any authed (**no RequireRole**) |
| `/notifications` + 3 role-prefixed aliases | NotificationsPage (Network.tsx) | any authed |
| `/bookmarks`, `/job-seeker/bookmarks` | BookmarksPage | student only (an admin passes because a real admin passes every RequireRole) |
| `/activity` + 3 role aliases | ActivityPage | any authed |
| `/analytics`, `/job-seeker/analytics`, `/professional/analytics` | Analytics (content depends on role) | any authed |
| `/settings` + 3 role aliases | Settings | any authed |
| `/{job-seeker,professional,recruiter}/help` | Help | any authed |

Global mounts in App.tsx: HeadManager, VersionChecker, ImpersonationWrapper, OnboardingOverlay, InstallPrompt, RecoveryHandler (hash `type=recovery` → `/reset-password`; `type=magiclink` → `/dashboard`), Toaster, NPSModal, SessionTimeout, ScrollToTop, CookieConsentBanner.

Route gaps:
- ⚠ `/p/:slug` is linked from ReferralJobs ("View professional") but no route exists, so it hits 404.
- ⚠ The protected `/help` route is shadowed by the public `/help`.
- ⚠ Role-prefixed shared routes don't enforce the prefix's role.

## 2. Pages (one line per item; desktop and mobile layouts differ on most app pages)
### Public and auth
- **Landing:**
  - Marketing homepage with sticky nav, hero CTA ("Find a professional — it's free"), interactive mock (3 tabs).
  - 5-scene carousel (autoplay, prev / play / next, dots), trust stats, "Why not LinkedIn" section.
  - 4 featured real professionals, role cards (recruiter card gated by `RECRUITER_VISIBLE`), FAQ, footer.
  - Data: `visibleProfessionals`; UTM capture (`lib/analytics`).
- **Login:**
  - Sign-in / sign-up toggle; name (sign-up only), email, password with show/hide.
  - Role picker: Job Seeker / Professional / Recruiter. Google button, LinkedIn button, forgot-password link.
  - `?invite=` code handling (`lib/invites`).
  - Lockout after 5 attempts for 15 min (localStorage). Role-mismatch error; an admin can pick any workspace.
- **AuthCallback:**
  - OAuth return: code / id_token exchange, Google popup postMessage, 10s timeout.
  - Looks up the role in `users`, then redirects; persists UTM.
- **ForgotPassword:** email form → `POST /api/forgot-password`; "check your email" state.
- **ResetPassword:**
  - Uses `?token=` (legacy hash links are rejected). New + confirm password, strength meter, 8–72 chars.
  - HIBP check, then `POST /api/reset-password`.
- **VerifyEmail:**
  - `?token&uid` path sets `users.email_verified`.
  - "Resend" button (`supabase.auth.resend`), "Skip for now".
- **Static pages:** About, Contact (mailto cards), Privacy, Terms, Cookies, NotFound (role-aware CTA), Forbidden, ServerError (reload).
- **Help:** FAQ search + accordion (4 FAQs); ticket form. ⚠ The form only opens `mailto:`; there is no backend.
- **GuidesPage:** 6 hard-coded guides; index and article views.
- **AudiencePage:** 4 audience variants with hero, stats, benefits, FAQ and JSON-LD.
- **CompanyReferral:** static `data/referral-seo` content: breadcrumb, CTAs, "Other companies" grid, JSON-LD, "Company not found" state.
- **DataHub:** "Market Intelligence" page.
  - Job Market / Finance tabs, charts, sortable/searchable DataTables, CSV export per tab.
  - ⚠ All data is mock; header sort is broken.
- **ReferralJobs:**
  - Active jobs that have a referrer. Search, job-type pills.
  - MatchScore, affinity badges (same college / ex-colleague), "Why this match", 6-stage pipeline progress.
  - Buttons: Request referral, Track, View professional (⚠ 404), Apply on company site, Find Matches, SocialShareButtons.
  - Data: `jobs`, `profiles_professional`, `public_profiles`, `findMatchesForJobSeeker`, `storeMatches`.

### Public profiles
- **JobSeekerPublic:**
  - Hero, skills, education, experience, certifications, projects, achievements, links.
  - Request Referral and Message buttons. ⚠ Request only works when the viewer is a professional; LinkedIn is read from `portfolio_url`.
- **ProfessionalPublic:**
  - TrustBadge / TrustLabel, VouchButton (`canVouch`/`createVouch`), Request Referral (disabled when at capacity), Message, Bookmark, ReportDialog.
  - Trust badges (`calculateReputationScore`), demand signal, capacity bar.
  - Contact info and company are masked until a referral is accepted.
- **RecruiterPublic:**
  - Contact Recruiter (starts conversation), Report, open positions with "Get Referral", benefits.
  - ⚠ Stats are hard-coded. Redirects to `/` if `!RECRUITER_VISIBLE`.

### Job seeker
- **StudentDashboard:**
  - Three layouts by profile completion (≤25 / <80 / ≥80%). Checklist, quick actions.
  - Stat cards: Referrals Sent, Acceptance, Active, Profile Views (⚠ Profile Views is `Math.random`).
  - DateRangeSelector, momentum chart, referral list, recommended jobs (`recommendJobsForCandidate`), saved professionals, activity.
- **StudentProfile:**
  - Inline header edit (name, headline, location, LinkedIn, GitHub) with draft autosave (`useProfileDraft`). Open-to-work switch, banner theme modal, copy profile link.
  - Tabs: About / Experience / Education / Projects / Skills, each with CRUD.
  - Career prefs form (roles, companies, interests, salary, languages); job prefs form (notice period, work mode, why fit).
  - Resume upload (PDF only, 10 MB), preview, download, delete (`uploadResume`, `deleteResume`, `openStoredFile`).
  - ProgressiveChips; referral history.
  - ⚠ Mobile trust score is hard-coded.
- **RequestReferral:** 7-step wizard.
  1. Pick a professional (search; TrustLabel; unverified warnings).
  2. Relationship radio + note + required policy acknowledgement.
  3. Resume upload (required).
  4. LinkedIn / GitHub / portfolio.
  5. Target role + message (≥40 chars).
  6. Review with per-section edit.
  7. Done: LinkedIn share, "Become a Professional" upsell.
  - Saves drafts. Rate limits: client 5/min plus server `checkServerRateLimit`; maximum 5 active requests; `logAndCheckActivity('mass_referral')`.
  - Calls `addRequest`.
- **Applications:**
  - v2 applications. Stat cards, 9 status tabs, search.
  - Withdraw (`withdrawApplication`), Take Screening link, data from `getCandidateApplications`.
- **JobAlerts:**
  - Create (keyword, location, type), list, delete.
  - Data: `job_alerts` table, with localStorage fallback. ⚠ Only "Remote" job type is persisted (`remote_only`).
- **FindProfessionals:**
  - Search; 6 sort options; filters for company (with its own search), location, skills; active-filter chips; clear all.
  - Cards show MatchScore and a bookmark toggle; filters open in a sheet on mobile.
  - Data: `findMatchesForJobSeeker`.
- **MyReferrals:**
  - Export CSV (`exportReferralsCSV`), 4 stat cards, 6 tabs, PipelineTracker.
  - Card actions: Cancel, Message, "Applied" (marks submitted), LinkedIn share. "New request" button.
- **JobDetail:**
  - Bookmark (`job_bookmarks`), share, deadline banner.
  - Apply via DirectRefer (`submitApplication`), Request Referral, Find a Professional, external apply link.
  - Skill-gap card (`getSkillGap`).
  - ⚠ "Active" badge is hard-coded; there is no Apply button on mobile.
- **ScreeningSubmit:**
  - Steps: questionnaire → SkillsAssessment → Video (flag `videoScreening`, off) → submit.
  - Gates: already passed; 7-day cooldown.
  - Inserts `screening_attempts`; sets application to `screening`; calls `onScreeningPassed`.
  - ⚠ Mobile skips the skills and video steps.
- **ScreeningResults:**
  - Best score, quality tier (Premium ≥80 / Standard ≥60), category bars, reviewer feedback, attempt history.
  - Continue / Retake after cooldown.
- **BookmarksPage:** saved-professional grid (uses ProfessionalCard).

### Professional
- **ProfessionalDashboard:**
  - Capacity bar.
  - Embedded components: OnboardingChecklist, TrustScoreHistory, IncentiveTracker.
  - 4 stat cards; pending requests with Accept/Decline; 6-month chart; activity; company openings.
  - Invite card: generate, copy and share link, with sent/signup stats (`lib/invites`). Messages preview.
- **ProfessionalProfile:**
  - Header edit (name, title, company, location, department, college, LinkedIn, GitHub) with drafts. Banner modal.
  - Switches: open for referrals, open to work, show in search (`show_on_find`).
  - Max referrals/month slider (1–20); referral policy text; open-position chips; skills add/remove (confirm).
  - TrustScoreHistory; change history (`profile_history`).
  - ⚠ Mobile is read-only, and its Message / Request buttons do nothing.
- **ReferralInbox:**
  - 4 stats, 6 tabs, search.
  - Card: CandidateCard, relationship and policy badges, InlinePipeline with Advance.
  - Actions: Accept (runs `runCandidateScreening` + behaviorScore), Decline (dialog with DECLINE_REASONS), Submit Referral, Message, LinkedIn share, Report, View resume (ResumePreview).
- **TalentSearch** (professional and recruiter):
  - Search; source, min-match and sort filters. Cards with match %, save, Invite (starts a conversation), Message.
  - Professionals get scores from `findMatchesForProfessional`. ⚠ Score is 0 for every other role.

### Recruiter
- **RecruiterDashboard:**
  - Hero with "Post a New Job". 4 KPI cards; active jobs; funnel chart; weekly chart; saved candidates; team activity.
  - CompanyTeam (via `rpc claim_company`).
  - ⚠ Edit and Pause icons have no handlers; the pipeline table shows "—" placeholders.
- **RecruiterJobs (manager):**
  - "Use Template" dropdown and "Post a job" (both create drafts).
  - **Postings tab:** search, checkboxes, bulk Pause / Close / Delete, inline edit (title, location, salary, deadline), Publish / Pause / Resume / Delete.
  - **Pipeline tab:** 4-column kanban with add candidate and advance. ⚠ Stage changes are not persisted.
  - **Applications tab:** job select, select-all, bulk Shortlist / Reject, CSV export, per-row status flow (`getJobApplications`, `updateApplicationStatus`).
- **BrowseJobsView** (student and professional, same file):
  - Search, type filter, View / Bookmark / Share.
  - Side effects: auto-closes expired jobs; scraper detection.
- **RecruiterProfile:**
  - Header edit (company, industry, size, website, LinkedIn); about + highlights; benefits; office locations; open positions; selected candidates; activity.
  - ⚠ Mobile only edits name and industry.
- **RecruiterScreening:**
  - Search, 4 tabs, select all pending, bulk Approve / Reject (dialog), expand evidence, Pass / Fail.
  - Pass/Fail updates the application and calls `notifyScreeningUpdate`.
  - ⚠ The `:jobId` param doesn't filter the list.
- **ScreeningAnalytics:** stats, funnel, donut, category bars. ⚠ Not scoped to the recruiter.
- **JobAnalytics:** per-job stats (`getJobStats`), stacked bar, top 5 jobs. ⚠ Screening totals aren't filtered per job.

### Shared
- **Analytics:**
  - Content by role: student (4 stats, 5 charts), professional/admin (2 charts), recruiter (funnel; time-to-hire shows "--").
  - DateRangeSelector. Header CSV export; per-chart PNG / PDF / CSV export (`lib/chartExport`).
- **Messages:**
  - Conversation search, pinned first, unread badges, `?conversation=` deep link.
  - Linkified text, read receipts; attachments (images inline, PDF preview, download).
  - Paperclip upload to `resumes/chat/...`; "Share your resume"; "⋮" copies the transcript.
  - Rate limits: 30/min client-side plus server check.
  - ⚠ Mobile has neither resume share nor copy.
- **NotificationsPage:**
  - Mark all read, search, 6 filter tabs, date grouping, 8 per page.
  - Deep links by entity type; clicking marks the item read.
- **ActivityPage:** timeline. ⚠ Its footer promises an export that doesn't exist.
- **Settings** (`?tab=`; MigrationReadiness at the top):
  - **Workspace:** VerificationModal with two options: work-email OTP (`rpc send_work_email_otp` / `verify_work_email_otp`) or ID-card upload to the `id-cards` bucket (`verification_requests`).
  - **Switch role:** `rpc request_role_change`.
  - **Notifications:** 7 switches stored in `notification_preferences`, plus sound (localStorage).
  - **Privacy:** ⚠ 4 switches stored in localStorage only. Hide company (professional only) is saved to the server.
  - **Security:** change password (re-auth, HIBP, reuse check via `passwordHistory`); sessions list (⚠ Revoke is a toast only); delete account (`rpc delete_my_account`; admins blocked).
  - **Appearance:** language and timezone (localStorage only).
  - **Billing:** disabled "Coming soon" tab.
  - ⚠ Mobile has no Switch role tab, and its Verify button does nothing.

### Admin (src/pages/admin)
- **AdminShell:**
  - Admin guard; AdminNotifications at the top.
  - Mobile: group cards + bottom-sheet drawer, plus a pill strip for the current group.
  - Nav groups (`data/admin-nav.ts`): Overview / People (Users, Referrals, Incentives) / Trust & Safety (Screening, Scoring, Approvals, Moderation) / Growth (Analytics, Acquisition) / System (Settings, Audit Log).
- **Overview:**
  - Refresh, urgency chips, 4 KPI cards, platform health %, growth / activity / funnel charts.
  - Pending-action cards, system health (uptime, latency, error rate, requests/min), recent `error_logs`, alerts card.
  - ⚠ Approvals and screening counts actually use the reports count; disputes is hard-coded 0.
- **Users:**
  - Role tabs, search, status filter, Refresh, CSV export (`exportUsersCSV`).
  - Bulk Suspend / Delete; per-row toggles (open for referrals, open to work, show_on_find).
  - Row actions: Edit, Suspend / Reactivate, force logout (`rpc invalidate_user_session`), Delete.
  - ⚠ The Master User Editor saves only the role; the inline role edit is dead code.
- **Approvals:**
  - Verification requests (Email OTP or ID card, with "View ID"): Approve / Reject via `rpc review_verification_request`.
  - Role-change requests: `rpc approve_role_change` / `reject_role_change`.
- **Moderation:** report tabs (All / Pending / Resolved / Dismissed); Resolve, Dismiss, "Ban & Dismiss", each with a confirm dialog.
- **Referrals:** read-only table of all referrals with status filter and search. ⚠ Badge styles don't match the filter values.
- **ScreeningQueue:**
  - Filters: search, status, track (⚠ not applied), date range, score range.
  - Tabs; bulk approve/reject; Pass / Fail; job and candidate links; AdminVideoReview modal (timestamped notes).
  - Realtime refresh.
- **ReviewerScoring:** queue list plus detail: answers, resume iframe, video, score slider, quality tier, notes, Approve / Reject, last 10 reviews.
- **Analytics:** 6 KPI link cards, users by role, status breakdown, conversion rate.
- **AcquisitionDashboard:**
  - 8 KPI cards, 12-week signups, funnel, company demand vs supply, 4 diagnostic rules.
  - ⚠ Acquisition sources always show "Not yet tracked".
- **IncentiveAdmin:** stat tiles, status filter, DataTable (search, sort, 10 per page), Approve / Reject on `referral_incentives`. ⚠ Actions are not audit-logged.
- **AuditLog:** last 100 `admin_logs` entries; table on desktop, cards on mobile; Refresh. No filters.
- **Settings:** 7 tabs.
  - **Kill switches** in `platform_settings`: maintenance_mode + message, referral_requests, job_postings, messaging, google_oauth, linkedin_oauth, email_auth.
  - **Rate limits** per role (⚠ Edit cycles through presets).
  - **Auto-deletion:** retention and notify-before settings.
  - **Announcements:** create, toggle, delete. ⚠ The target audience isn't stored.
  - **Trust score override** (`manualOverrideTrustScore`).
  - **Screening criteria templates:** apply to a job or globally.
  - **GDPR:** export JSON, request deletion.

## 3. Roles
- **Job seeker (`student`):**
  - Profile and resume; browse jobs; job alerts; find and bookmark professionals.
  - Request referrals (wizard, 5 active max); track referrals and applications; apply to jobs.
  - Take screenings; message; view analytics; verify identity; request a role switch.
- **Professional:**
  - Profile and referral settings (capacity, policy, positions, open toggles).
  - Inbox: accept / decline / advance / submit; talent search and invite.
  - Vouch for others; earn incentives (+100 points per acceptance, `autoAwardOnAcceptance`); invite links; trust score; analytics.
- **Recruiter** (visible because `RECRUITER_VISIBLE=true`):
  - Company profile; job CRUD with templates and bulk actions; applications pipeline and export.
  - Screening review; talent search; job and screening analytics; company team (`claim_company`).
- **Admin:**
  - Every `/admin/*` page; passes every RequireRole.
  - **"View as" role:** UserMenuItems shows "View as Job Seeker / Professional / Recruiter" and "Switch back to Admin". It only sets `viewingAs`, which is UI state: it never writes `users.role`, and the admin still sees their own data.
  - **User impersonation** (`lib/impersonation.ts` + ImpersonationBanner): ⚠ `startImpersonation` is never called, so there is no way to start it. Even if called, it only sets a localStorage flag and logs; it doesn't change the session.
  - Admins cannot delete their own account.

## 4. Emails
- **`api/forgot-password.js`:**
  - Rate limit 3/min and 10/hour per IP + email.
  - Generates a recovery link with `supabase.auth.admin.generateLink`, then sends "Reset your DirectRefer password" through **Resend** from `noreply@directrefer.in`.
  - Link points to `/reset-password?token=`, expires in 1h. Response is non-enumerating.
- **`api/reset-password.js`:** verifies the token hash, checks HIBP, updates the password, then signs out all sessions.
- **Other `api/` functions (not email):**
  - `me.js`: GET current profile.
  - `jobs.js`: CRUD.
  - `referrals.js`: CRUD + PATCH status.
  - `admin.js`: users list/role/status/delete and jobs status/delete, all logged to `admin_logs`.
  - `file-url.js`: 10-minute signed URLs for the `resumes` and `video-interviews` buckets. Access is allowed if the caller is the owner, an admin, or shares a referral, application or conversation with the owner.
  - `profile-draft.js`: GET/PUT `profile_drafts`.
  - `api/lib/*`: auth, CORS, Zod validation.
  - ⚠ The frontend calls none of `me`, `jobs`, `referrals`, `admin` or `profile-draft`; everything goes through the Supabase client directly. Only `file-url`, `forgot-password` and `reset-password` are used.
- **`src/lib/email.ts`** posts to `/api/send-email`. ⚠ **That function doesn't exist (never in git history), so every email below silently fails:**
  - `sendReferralStatusEmail` — triggered by AppContext when a professional accepts or declines; goes to the seeker.
  - `sendReminderEmail` — goes to the professional for requests pending ≥3 days; runs client-side once per session, deduplicated in localStorage.
  - `sendVerificationEmail` — unused.
  - `sendPasswordResetOtpEmail` — unused.
- **`supabase-email-templates/`:** `reset-password.html` and `-minimal.html` (`{{ .ConfirmationURL }}`), used by Supabase's native auth mails. Signup confirmation and resend use Supabase defaults.
- **Email notification preferences** (product announcements, weekly digest) are saved, but no sender exists.

## 5. Notifications
- **In-app storage:** the `notifications` table, written via `rpc notify_user` (`notifyUser`) or a direct insert.
- **AppContext triggers:**
  - `referral_request` → professional
  - `referral_{status}` → seeker
  - `referral_submitted`
  - application status changes
- **Other triggers:**
  - `notifyScreeningUpdate` (RecruiterScreening)
  - `notifyNewMatch` (`v2/matching`)
  - `notifyJobDeadlineApproaching` (unused)
  - `notifyStateChange` (`v2/api`, unused)
- **Where they show:** NotificationsPage and the topbar bell (a link, no dropdown). AdminNotifications filters admin types and has its own realtime channel.
- **Realtime (AppContext):**
  - `realtime-notifications` (INSERT, own user_id)
  - `realtime-messages` (INSERT on messages, then appends to the conversation and raises a browser notification)
  - `realtime-referrals` (UPDATE where `requester_id` = me, then refetch and browser notification)
  - Admin pages add `admin-notifications` and `screening-queue-realtime`.
- **Browser and push:**
  - `requestNotificationPermission` runs on load; `showNotification` goes through the service worker's postMessage; notification sound is optional.
  - ⚠ **There is no real push.** No VAPID key (`applicationServerKey: undefined`), the subscription is stored in localStorage only, no backend sender, and `public/sw.js` has no `push` handler. sw.js only does caching (assets, images, fonts; offline fallback to `/`).
- `notificationRetry.ts` is a no-op stub.

## 6. Payments, plans and incentives
- **No payment integration:** no Stripe, Razorpay or PayPal code (Razorpay appears only as company data).
- **Settings → Billing:** locked "Coming soon — free for all users" tab.
- **Free tier:** everything is free; copy says "free for job seekers". AudiencePage FAQ mentions "premium features" that don't exist.
- **Limits:**
  - Max 5 active referral requests per seeker.
  - Professional capacity per month (`referral_capacity`, default 5; `professional_capacities` used in matching).
  - Admin rate limits (⚠ stored, not enforced).
  - Client and server rate limits (`lib/rateLimit`).
- **Incentives** (`lib/incentives.ts`, table `referral_incentives`):
  - Types: points, badge, monetary. Statuses: pending → approved → paid.
  - +100 points awarded automatically on accept.
  - IncentiveTracker on ProfessionalDashboard; IncentiveAdmin approves or rejects. No payout flow.
- **"Premium" quality tier:** screening tier (score ≥80), not a paid plan.

## 7. App chrome
- **layout.tsx (desktop):**
  - Collapsible sidebar (Ctrl/Cmd+B; state in the `sidebar_state` cookie).
  - Role nav:
    - Student: Dashboard, Profile, Browse Jobs; More: Applications, Referrals, Job Alerts, Bookmarks, Activity, Analytics.
    - Professional: Dashboard, Profile, Find Candidates; More: Inbox, Browse Jobs, Activity, Analytics.
    - Recruiter: Dashboard, Profile, Jobs, Screening; More: Talent, Applications, Activity, Analytics.
    - Admin: 5 groups.
  - Footer: Settings, Admin, Help, user card.
  - AnnouncementBanner, Breadcrumbs with H1, IsThisYouCard.
- **Topbar:** fake search (opens the palette), Quick actions, Messages with unread count, bell, role chip, avatar menu (UserMenuItems: profile, admin panel, view-as, settings, notifications, theme toggle, logout).
- **Command palette** (Ctrl/Cmd+K): Pages by role, People (first 6 professionals), Actions (request referral, theme, help).
- **Mobile:**
  - MobileHeader: back button, route title, bell, account sheet.
  - MobileBottomNav, 5 tabs per role:
    - Student: Dashboard / Jobs / Referrals / Pros / Profile
    - Professional: Dashboard / Requests / Talent / Earnings / Profile
    - Recruiter: Dashboard / Jobs / Candidates / Pipeline / Profile
    - Admin: People / Referrals / Admin / Trust / Profile
  - No sidebar, announcements or palette on mobile.
- **Onboarding:**
  - OnboardingOverlay: global 3-step carousel per role; dismissal stored as `onboarding_dismissed`.
  - OnboardingChecklist: professional only, 5 auto-checked items, dismiss.
  - OnboardingWizard: **unused**.
- **CookieConsentBanner:** Accept / Reject (localStorage `dr_cookie_consent`). ⚠ Reappears after Reject.
- **SessionTimeout:** warning at 30 min idle, sign-out at 35 min; countdown modal with "Stay logged in" / "Sign out".
- **InstallPrompt:** PWA install via `beforeinstallprompt`; iOS gets an instructions modal; dismissal persisted.
- **AnnouncementBanner:** active, non-expired `announcements` rows; types info / warning / maintenance; dismissal in localStorage. No role targeting.
- **NPSSurveyModal:** opens when a referral is accepted; 1–10 score plus feedback, saved to `nps_responses`. ⚠ The "already submitted" flag is never checked.
- **Also global:** HeadManager (per-route SEO/OG; noindex on app routes), VersionChecker, ScrollToTop, ErrorBoundary, SkipToContent, Toaster.

## 8. Chrome extension (`chrome-extension/`)
- **What it does:**
  - MV3 extension that runs on LinkedIn Jobs and Naukri pages and detects the company name.
  - Queries `profiles_professional` over the Supabase REST API with the anon key (company + `open_for_referrals`; needs `fix-extension-rls.sql`).
  - Shows a sidebar with the referrer count and a "Request a Referral" link to `directrefer.in/referral/{slug}`.
  - Popup highlights which supported site is active; background opens directrefer.in on install.
- ⚠ **It is effectively broken:**
  - `manifest.json` content_scripts don't load `config.js`, so `CONFIG` is undefined and the placeholder URL and key are used.
  - The icon PNGs are missing (only `create-icons.html` exists).

## 9. Feature flags
- **`src/config/features.ts`:** `isFeatureEnabled` with aiParsing, videoScreening, aiScreeningScore, advancedAnalytics, priorityListing, all `false`. Only `videoScreening` is read (ScreeningSubmit).
- **`RECRUITER_VISIBLE = true`** (`data/constants.ts`): gates recruiter UI in Landing, Login, layout, command palette, OnboardingOverlay, NotFound, RecruiterPublic and admin Overview/Users.
- **Admin kill switches** in `platform_settings` (maintenance_mode, referral_requests, job_postings, messaging, google/linkedin/email auth): ⚠ **stored only, never read by the app.**
- **Runtime schema probes** (`lib/v2/probes.ts` `getV2FeatureFlags`, plus `*Supported()` in db.ts): detect optional tables and columns.

## 10. Unused code (nothing imports it)
- **Components:**
  - CapacityMeter.tsx (the dashboard uses an inline bar)
  - ChartTooltip.tsx (Analytics defines its own)
  - LoadingSpinner, OnboardingWizard, PageWrapper, PhoneVerification, ReferenceForm, ScrollToTopOnNavigate, TrustGate, TwoFactorSetup
- **Barrels:** `components/atoms`, `molecules` and `organisms` `index.ts` are never imported. AGENTS.md says to use them; nothing does.
- **Layouts:** `src/layouts/index.tsx` (Auth/Public/Dashboard/Settings/Wizard layouts) has no `@/layouts` importers.
- **Lib:** consent.ts, matchExport.ts, queryMonitor.ts, resumeParser.ts. `stores/ui.ts` is the only Zustand store and is unused.
- **Unused functions:** `startImpersonation`, `updateUserProfileAdmin`, `sendVerificationEmail`, `sendPasswordResetOtpEmail`, `notifyJobDeadlineApproaching`, `notifyStateChange`.
- **Unused API endpoints:** `/api/me`, `/api/jobs`, `/api/referrals`, `/api/admin/*`, `/api/profile-draft` (drafts use `useProfileDraft`).
- `useQueryHooks.ts` is used only by IsThisYouCard and SmartFill.
- **Stale docs:**
  - AGENT_CONTEXT.md says `api/reset-password.js` was deleted (it exists) and lists `api/send-email.js` and `server/index.js` (neither exists).
  - `api/README.md` lists the jobs, referrals and admin endpoints, which the frontend doesn't call.
