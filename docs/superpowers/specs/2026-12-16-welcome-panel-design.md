# Welcome panel: profile import and writing help

Status: draft for owner approval, 2026-12-16.

## Intent

Most profiles on DirectRefer are thin, and a thin profile gets fewer referrals. The owner wants people to fill in their profile with almost no typing, by importing a resume or their LinkedIn details, without ever being blocked from the app. Everyone gets into their dashboard first. Then they are asked.

## Goals

- When a job seeker or professional enters the website or the installed app and their profile is missing essentials, a welcome panel slides in after the dashboard has loaded.
- The panel offers four ways to fill the profile: upload a resume (PDF or Word), paste resume text, use their LinkedIn PDF export or pasted LinkedIn text, or fill it in by hand.
- Imported details are shown next to the current values. The user keeps or replaces each field, edits anything, and confirms that the details are accurate before anything is saved. Nothing is overwritten without their choice, and nothing is made up.
- A free writing helper (Improve writing, Fix grammar, Make professional, Make concise) is available on the headline, summary/bio and experience descriptions.
- It applies to everyone: new sign-ups on their first visit, and existing users with incomplete profiles on their next visit.
- Once the essentials are complete, a short "You're all set" message appears, and the panel and reminders stop.

## Non-goals

- No gate. The dashboard is never blocked, redirected or delayed.
- No LinkedIn sign-in or LinkedIn API. LinkedIn's free sign-in only returns name, email and photo; work history is for LinkedIn partners only. Adding it would also change the login page, which is frozen.
- No scraping of LinkedIn URLs. A pasted LinkedIn URL is saved as a link, never fetched.
- No paid AI, and no server-side resume reading. Files are read in the browser and never sent anywhere except the existing resume upload, if the user chooses it.
- No new database tables or columns, and no migrations.
- In-browser AI (WebGPU) is not part of this release. It is a later, opt-in phase.

## Anti-goals (failure even if it works)

- The panel shows up for someone whose profile is already complete, or reappears after "Maybe later" on every visit.
- A wrong guess from the parser silently replaces something the user typed.
- Two separate prompts compete for attention after sign-up.
- The login page changes in any way.

## Constraints

- Owner rules: keep the login page exactly as it is; never remove or weaken a feature; no invented claims; no data deletion; small commits on a separate branch; no deploy without the owner's approval each time.
- Reuse the existing pieces instead of copying them:
  - `src/components/SmartFill.tsx`: the import dialog with PDF, paste and one-line modes, and keep/replace review.
  - `src/lib/profileParser.ts`: the parser.
  - `src/lib/pdfText.ts`: PDF text extraction (pdfjs-dist, already installed).
  - `src/lib/onboarding.ts` and `OnboardingChecklist`: the existing "Complete your profile" percentage and steps.
  - `IsThisYouCard`: the post-sign-up "Is this you?" confirmation.
- `AuthContext` already sets `localStorage['dr_confirm_pending']` at sign-up. This feature may read that flag but must not change `AuthContext`, because it is part of the frozen sign-in flow.
- Save only into fields that already exist:
  - Job seeker (`StudentProfile`): name, headline, location, skills, experience[], education[], projects[], certifications[], achievements[], links, resumeFile.
  - Professional: name, designation, company, location, yearsExp, skills, bio, phone, linkedinUrl, githubUrl.
  - A job seeker profile has no summary or phone field, so those are not offered to job seekers.
- Free and open-source only. The one new dependency is `mammoth` (BSD-2, browser build) for Word files, loaded only when a .docx is chosen.

## Approaches considered

- **A. Welcome panel that opens the existing import tool (chosen by the owner).** A slide-in panel, from the bottom on phone and the side on desktop, launches an extended `SmartFill`. There is one import tool and one review screen everywhere, and the profile page's existing Import button gets the same improvements.
- **B. A full-page `/welcome` wizard before the dashboard.** More room, but it repeats most of `SmartFill` and takes over the screen first, which is close to the gate the owner ruled out.
- **C. Read resumes on a server.** Adds cost and sends resumes to another service for no gain over in-browser reading. Rejected.

## Design

### Who sees the panel, and when

- Roles: job seeker (`student`) and professional. Recruiters and admins never see it: a resume doesn't describe a company, and recruiters keep their existing checklist. (Claude's call.)
- "Essentials" are the profile items from `onboarding.ts`, without the action items:
  - Job seeker: headline, 3+ skills, experience, resume. "Send your first request" is not an essential.
  - Professional: company and role, bio, 3+ skills, roles you can refer for, referral policy. "Turn on referral requests" is not an essential.
- The panel shows when all of these are true:
  - The role is job seeker or professional.
  - The profile data has finished loading.
  - At least one essential is missing.
  - The user is on any page inside the signed-in app.
  - The panel is not snoozed.
- It slides in about 1.5 s after the page has rendered, never over an open dialog.
- "Maybe later" snoozes it for 3 days. After that the panel does not slide in again: the reminder becomes the existing dashboard checklist card, with a new "Fill from resume or LinkedIn" button. (Owner chose a 3-day "later". Making later visits a card, not a pop-up, is Claude's call, so the panel is shown at most twice per device.)
- Closing with the X counts as "Maybe later".
- Snooze state is stored per user per device in `localStorage` (`dr_welcome_<userId>` = `{ snoozedUntil, shownCount }`), so no database change is needed.

### The "Is this you?" card merges into the panel

- When `dr_confirm_pending` is set (a fresh sign-up), the panel's first section is the existing "Is this you?" confirmation: name and company guessed from the email, with Confirm and Fix it. Its behaviour and the done flags stay the same.
- Its logic moves into a shared hook (`useConfirmCard`) used by both the panel and the card.
- For job seekers and professionals, the standalone `IsThisYouCard` stops rendering, so there is only one prompt.
- Recruiters, who never get the panel, keep the standalone card exactly as today. (Claude's call, so no role loses the feature.)

### The panel

```
┌──────────────────────────────────────────┐
│  Let's finish your profile        60%     │
│  Professionals read this before they      │
│  refer you. Takes about 2 minutes.        │
│                                           │
│  [ Upload resume  (PDF or Word) ]         │
│  [ Paste resume text ]                    │
│  [ Use my LinkedIn PDF or text ]   (how?) │
│  [ Fill it in myself ]                    │
│                                Maybe later │
└──────────────────────────────────────────┘
```

- The percentage and the missing items come from `onboardingFor` (the existing source of truth).
- "(how?)" opens two short steps for downloading the LinkedIn PDF (Profile → More → Save to PDF), with no external link that claims to fetch data.
- "Fill it in myself" goes to the role's profile page.
- Phone: a bottom sheet with 44 px tap targets. Desktop: a right-side panel about 420 px wide. Esc closes it. Focus is trapped and returns to where it was.

### Import (extending `SmartFill`)

- `SmartFill` gains an `initialMode` prop so the panel can open it straight on upload, paste or LinkedIn.
- File upload accepts .pdf (existing) and .docx (new, via `mammoth`). The limit stays 10 MB. Old .doc files get the existing "couldn't read that, paste the text instead" message.
- Resume and LinkedIn text go through `detectAndParse`. The parser is extended to find, from section headings:
  - all jobs (title, company, dates, description), not only the current one;
  - certifications, projects and achievements;
  - the phone number (professionals only).
- Every guess keeps its high/low confidence. Low-confidence fields default to "keep" when the profile already has a value.
- Lists merge without duplicates: an imported job matching an existing one (same title and company, case-insensitive) is not added twice.
- **Professionals: a last short step.** A resume can't hold the two professional essentials "roles you can refer for" and "referral policy". After the review, professionals get one short step with:
  - a chip input for roles, pre-filled from the imported job title;
  - a one-line referral policy, with an example in the placeholder.

  The step can be skipped, and anything skipped stays on the checklist. This keeps the panel's percentage the same as the checklist's. (Claude's call.)
- The review step adds a required checkbox, "I've checked these details and they're accurate", before Save is enabled. This is the consent step.
- For job seekers who uploaded a file, a checkbox "Also use this file as my resume" (on by default) saves it through the existing `uploadResume`.
- **Autosave:** the parsed result and the user's keep/replace choices and edits are saved to `localStorage` (`dr_import_draft_<userId>`) as they change. Reopening the panel offers "Continue where you left off". The draft is deleted after a successful save, after "Discard", or after 7 days.

### Writing helper

- Shown as a small "Improve" menu next to the headline, professional bio and experience description fields, both in the review step and on the profile pages.
- The four actions are deterministic JavaScript in `src/lib/writingAssist.ts`:
  - **Fix grammar:** capitalisation, spacing, repeated words, a/an, common misspellings, final punctuation.
  - **Make concise:** remove filler phrases, collapse long whitespace, trim to the field's limit at a sentence boundary.
  - **Make professional:** replace casual words with neutral ones from a word list, remove emoji and exclamation marks, first-person cleanup for headlines.
  - **Improve writing:** grammar plus concise plus stronger verbs from a verb list ("worked on" becomes "built", "helped with" becomes "supported").
- The helper never adds facts, numbers, companies or claims that weren't in the text.
- The result is shown as a preview with Use or Cancel, and is never applied automatically.
- Later phase, not in this release: an "Use in-browser AI" switch (WebGPU, desktop only, about a 1 GB one-time download) that would replace these rules when available, with the rules as the fallback.

### After completion

- When the essentials go from missing to complete in a session, a toast reads "You're all set. Your profile is ready for referrals."
- The panel follows the profile itself: no separate "finished" flag is stored. Because the profile lives in the database, someone who completes it on their phone sees no panel on desktop either.
- If a profile later drops below the essentials (say, skills are deleted), the panel can return under the same rules: at most twice per device, with the 3-day snooze. (Claude's call.)
- The checklist card already hides itself when complete.
- Reminders: in-app, the checklist card is the reminder. No new notification types or emails are added, because there are no reminder settings in the database to switch on without a migration. (Claude's call; the owner can ask for email reminders as a later phase.)

### Errors

- Unreadable file, scanned PDF with no text, or a file that is too large: the existing friendly messages, with a "paste the text instead" button.
- Save fails: the existing "Nothing was saved, try again" message. The draft is kept so nothing is lost.
- Parser finds nothing: "We couldn't find profile details in that. Try pasting the text, or fill it in yourself."

## Testing

- Unit tests:
  - Docx and resume-section parsing on sample texts, including multiple jobs, certifications, projects and achievements.
  - Duplicate-merge rules.
  - Every writing-helper action, including "never adds words that weren't there", beyond a fixed allowlist of verb swaps.
  - The rules for when the panel shows, and the snooze.
- Screenshots on phone and desktop:
  - The panel.
  - Each import mode.
  - The review step with the accuracy checkbox.
  - The finished state.
- Login pixel test 5/5, PWA 5/5 and the full page sweep before release.

## Left to the builder

- Exact animation timings, copy polish within the tone above, and the parser's heading word lists.
- The panel reads its data from `AppContext`. The job seeker "resume" essential counts only when a file is uploaded, as `hasResume` does today. Tests use the existing vitest setup and the Playwright suites.
- Whether the panel's open/close state lives in Zustand or local component state.
