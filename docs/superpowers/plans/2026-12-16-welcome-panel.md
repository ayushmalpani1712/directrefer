# Welcome Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After job seekers and professionals enter the app, a non-blocking welcome panel offers to fill their profile from a resume (PDF/Word), pasted text or their LinkedIn PDF/text. Imported details are reviewed before saving, and a free rule-based writing helper is available.

**Architecture:**
- Pure logic lives in small `src/lib` modules, each unit-tested: panel rules, Word reading, resume sections, the writing helper and the import draft.
- `SmartFill` stays the single import and review tool and gains new modes and fields.
- A new `WelcomePanel` (shadcn `Sheet`) mounts once in the app layout and opens `SmartFill`.
- `IsThisYouCard` logic moves into a hook, so the panel and the recruiter-only card share it.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind 3, shadcn/ui (`Sheet`), vitest, Playwright, pdfjs-dist (existing), mammoth (new, BSD-2).

**Spec:** `docs/superpowers/specs/2026-12-16-welcome-panel-design.md`

## Global Constraints

- Never block, redirect or delay the dashboard. The panel only overlays.
- Do not modify `src/pages/Login*`, `src/context/AuthContext.tsx`, `AuthCallback` or `VerifyEmail` (login freeze). Reading `localStorage['dr_confirm_pending']` is allowed.
- No new database tables, columns or migrations. Save only through the existing `updateStudent`, `updateProfessional`, `updateRecruiter` and `uploadResume`.
- Never overwrite an existing value without the user choosing "replace". Never invent facts: the parser and writing helper may only output words found in the input, plus fixed word-list swaps.
- No paid APIs and no network calls for parsing. `mammoth` is loaded with dynamic `import()` only when a .docx is chosen.
- Roles: the panel shows for `student` and `professional` only. An admin viewing as another role never sees it.
- Snooze: "Maybe later" or the X snoozes for 3 days (`SNOOZE_MS = 3 * 24 * 60 * 60 * 1000`). The panel slides in at most 2 times per device per user (`MAX_SHOWS = 2`), and appears 1500 ms after render.
- localStorage keys: `dr_welcome_<userId>` → `{ snoozedUntil: number, shownCount: number }`; `dr_import_draft_<userId>` → draft, which expires after 7 days.
- File limit 10 MB. Pasted text is capped at 50,000 characters.
- Copy:
  - Panel title: "Let's finish your profile".
  - Panel subtitle: job seekers "Professionals read this before they refer you. Takes about 2 minutes."; professionals "Candidates read this before they ask you. Takes about 2 minutes."
  - Option buttons: "Upload resume (PDF or Word)", "Paste resume text", "Use my LinkedIn PDF or text", "Fill it in myself".
  - Snooze button: "Maybe later".
  - Accuracy checkbox: "I've checked these details and they're accurate".
  - Resume checkbox: "Also use this file as my resume".
  - Completion toast: "You're all set. Your profile is ready for referrals."
  - No-result message: "We couldn't find profile details in that. Try pasting the text, or fill it in yourself."
- Touch targets are at least 44 px on phone. No code comments (project rule).

## Review Focus

1. **localStorage unavailable** (private mode or quota errors). The panel still works, shows at most once per page load, and never throws. Covered by the Task 1 test `storage failures fall back safely`.
2. **Scanned PDF, or a resume with no section headings.** No crash; basic fields are still offered; empty results show the no-result message with a paste fallback. Covered by the Task 3 test `resume without headings` and a Task 6 step.
3. **Admin viewing as a job seeker or professional.** The panel never appears for an admin. Covered by the Task 1 test `admins never see the panel`.
4. **Very large pasted text (over 50k characters).** Truncated before parsing, with no UI freeze. Covered by the Task 3 test `caps input length`.
5. **An import that matches existing jobs.** No duplicate experience entries. Covered by the Task 3 test `mergeExperience skips duplicates`.

---

### Task 1: Panel rules and shared onboarding data

**Files:**
- Create: `src/lib/welcomePanel.ts`, `src/lib/welcomePanel.test.ts`, `src/hooks/useOnboardingData.ts`
- Modify: `src/lib/onboarding.ts` (add `ESSENTIAL_IDS`), `src/pages/StudentDashboard.tsx:69-80` and `src/pages/ProfessionalDashboard.tsx:140-150` (use the hook instead of inline data)

**Interfaces:**
- Produces:
  - `ESSENTIAL_IDS: Record<'student' | 'professional', string[]>`: `student: ['headline','skills','experience','resume']`, `professional: ['company','bio','skills','positions','policy']`
  - `essentialsMissing(role: Role, data: OnboardingData): OnboardingItem[]`
  - `type WelcomeState = { snoozedUntil: number; shownCount: number }`
  - `readWelcomeState(userId: string): WelcomeState`, `writeWelcomeState(userId: string, s: WelcomeState): void`; both swallow storage errors
  - `shouldShowWelcome(args: { realRole: Role; role: Role; loaded: boolean; data: OnboardingData; state: WelcomeState; now: number }): boolean`
  - `snooze(state: WelcomeState, now: number): WelcomeState` sets `snoozedUntil = now + SNOOZE_MS`
  - `SNOOZE_MS`, `MAX_SHOWS`
  - `useOnboardingData(): { role: Role; realRole: Role; loaded: boolean; data: OnboardingData }` built from `useApp()`, with exactly the fields the two dashboards pass today

- [ ] **Step 1: Write failing tests** in `src/lib/welcomePanel.test.ts`:

```ts
const incomplete = { headline: '', skills: [], experienceCount: 0, hasResume: false }
const complete = { headline: 'SWE', skills: ['a','b','c'], experienceCount: 1, hasResume: true }
const fresh = { snoozedUntil: 0, shownCount: 0 }
const base = { realRole: 'student' as const, role: 'student' as const, loaded: true, now: 1_000 }

it('shows for an incomplete job seeker', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: fresh })).toBe(true))
it('hides when essentials are complete even if first request is missing', () =>
  expect(shouldShowWelcome({ ...base, data: { ...complete, requestCount: 0 }, state: fresh })).toBe(false))
it('hides until loaded', () => expect(shouldShowWelcome({ ...base, loaded: false, data: incomplete, state: fresh })).toBe(false))
it('hides for recruiters', () => expect(shouldShowWelcome({ ...base, realRole: 'recruiter', role: 'recruiter', data: {}, state: fresh })).toBe(false))
it('admins never see the panel', () => expect(shouldShowWelcome({ ...base, realRole: 'admin', role: 'student', data: incomplete, state: fresh })).toBe(false))
it('respects snooze', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: snooze(fresh, 1_000) })).toBe(false))
it('returns after snooze ends', () => expect(shouldShowWelcome({ ...base, now: 1_000 + SNOOZE_MS + 1, data: incomplete, state: { snoozedUntil: 1_000 + SNOOZE_MS, shownCount: 1 } })).toBe(true))
it('stops after MAX_SHOWS', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: { snoozedUntil: 0, shownCount: 2 } })).toBe(false))
it('professional with openForReferrals off but essentials done is complete', () =>
  expect(essentialsMissing('professional', { company: 'X', bio: 'b'.repeat(50), skills: ['a','b','c'], openPositions: ['SWE'], referralPolicy: 'p', openForReferrals: false })).toEqual([]))
it('storage failures fall back safely', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
  expect(readWelcomeState('u1')).toEqual({ snoozedUntil: 0, shownCount: 0 })
  expect(() => writeWelcomeState('u1', fresh)).not.toThrow()
})
```

- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/lib/welcomePanel.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `welcomePanel.ts` and `ESSENTIAL_IDS`. `essentialsMissing` filters `onboardingFor(role, data).items` to `ESSENTIAL_IDS[role]` and keeps the ones not done. Then implement `useOnboardingData` and switch both dashboards to `<OnboardingChecklist role={role} data={data} />` from the hook.
- [ ] **Step 4: Run the tests.** Run: `npx vitest run src/lib` and `npx tsc -p tsconfig.app.json --noEmit`. Expected: all pass, no type errors.
- [ ] **Step 5: Commit.** `git commit -m "feat(welcome): rules for when the welcome panel shows"`

### Task 2: Read Word resumes

**Files:**
- Create: `src/lib/docxText.ts`, `src/lib/resumeFile.ts`, `src/lib/resumeFile.test.ts`
- Modify: `package.json` (`npm i mammoth`)

**Interfaces:**
- Consumes: `extractPdfText`, `validatePdfFile`, `PdfExtractResult` from `src/lib/pdfText.ts`
- Produces:
  - `extractDocxText(file: File): Promise<PdfExtractResult>`: dynamic `import('mammoth/mammoth.browser')`, then `extractRawText({ arrayBuffer })`
  - `RESUME_ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'`
  - `validateResumeFile(file: File): { ok: true; kind: 'pdf' | 'docx' } | { ok: false; reason: 'too-large' | 'wrong-type'; message: string }`
  - `extractResumeText(file: File): Promise<PdfExtractResult>`, which dispatches by kind

- [ ] **Step 1: Write failing tests:**
  - `validateResumeFile` accepts `cv.docx` with the docx MIME type, and `cv.PDF`.
  - It rejects `cv.doc` with reason `'wrong-type'`.
  - It rejects an 11 MB docx with reason `'too-large'` and the existing message "File is larger than 10 MB. Try a smaller export or paste the text instead."
  - `extractResumeText` on a docx calls the mocked mammoth (`vi.mock('mammoth/mammoth.browser', () => ({ default: { extractRawText: async () => ({ value: 'Jane Doe\nEngineer' }) } }))`) and returns `{ ok: true, text: 'Jane Doe\nEngineer', pages: 1 }`.
  - An empty mammoth result returns `{ ok: false, reason: 'no-text' }`.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/lib/resumeFile.test.ts`. Expected: FAIL.
- [ ] **Step 3: Install and implement.** Run `npm i mammoth`, then implement the two modules. If TypeScript can't find types for the mammoth path, add a `declare module 'mammoth/mammoth.browser'` in `src/types/mammoth.d.ts`.
- [ ] **Step 4: Run the checks.** Run: `npx vitest run src/lib/resumeFile.test.ts` and `npm run build`. Expected: pass. The build output has mammoth in its own chunk, not in `index-*.js`; check with `grep -l mammoth dist/assets/index-*.js` printing nothing.
- [ ] **Step 5: Commit.** `git commit -m "feat(import): read Word (.docx) resumes in the browser"`

### Task 3: Resume sections in the parser

**Files:**
- Create: `src/lib/resumeSections.ts`, `src/lib/resumeSections.test.ts`
- Modify: `src/lib/profileParser.ts` (`ParsedProfile` gains optional fields; `detectAndParse` caps input and attaches sections)

**Interfaces:**
- Produces:
  - `interface ExperienceGuess { title: string; org: string; period: string; desc: string }` (same shape as `StudentProfile.experience[number]`)
  - `interface ProjectGuess { name: string; desc: string; tags: string[] }`
  - `ParsedProfile` gains: `experiences?: FieldGuess<ExperienceGuess[]>`, `certifications?: FieldGuess<string[]>`, `projects?: FieldGuess<ProjectGuess[]>`, `achievements?: FieldGuess<string[]>`, `phone?: FieldGuess`
  - `parseResumeSections(text: string): Pick<ParsedProfile, 'experiences' | 'certifications' | 'projects' | 'achievements' | 'phone'>`
  - `mergeExperience(existing: ExperienceGuess[], incoming: ExperienceGuess[]): ExperienceGuess[]`, which matches on lowercase trimmed `title + '|' + org`
  - `mergeStrings(existing: string[], incoming: string[]): string[]`, case-insensitive, keeps existing order first
  - `MAX_PARSE_CHARS = 50_000`

- [ ] **Step 1: Write failing tests** using a fixture string with these headings:
  - "EXPERIENCE": two jobs, "Software Engineer — Acme Corp — Jan 2021 – Present" with a bullet, and "Intern, Beta Ltd, 2019 - 2020".
  - "CERTIFICATIONS": "AWS Certified Developer".
  - "PROJECTS": "Ledger App: budgeting tool (React, Node)".
  - "ACHIEVEMENTS": "Won Smart India Hackathon 2022".
  - The phone number "+91 98765 43210".

  Assertions:
  - `experiences.value` has length 2: `[0]` is title 'Software Engineer', org 'Acme Corp', and period contains '2021'; `[1].org` is 'Beta Ltd'.
  - `certifications.value` equals `['AWS Certified Developer']`.
  - `projects.value[0]` has name 'Ledger App' and tags `['React','Node']`.
  - `achievements.value` equals `['Won Smart India Hackathon 2022']`.
  - `phone.value` is '+91 98765 43210'.
  - `resume without headings`: `parseResumeSections('Just a paragraph about me.')` returns `{}` and does not throw.
  - `caps input length`: `detectAndParse('a '.repeat(60_000))` returns within 500 ms. Measure with `performance.now()`.
  - `mergeExperience skips duplicates`: merging `[{title:'software engineer',org:'ACME CORP',...}]` with the two fixture jobs gives length 2.
  - Every output string appears in the input: for each extracted value `v`, `expect(fixture.toLowerCase()).toContain(v.toLowerCase())`, which is the no-invention check.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/lib/resumeSections.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Find headings with a case-insensitive line match against word lists:
  - experience: "experience", "work experience", "employment", "professional experience"
  - certifications: "certifications", "licenses & certifications", "certificates"
  - projects: "projects"
  - achievements: "achievements", "awards", "honors & awards", "accomplishments"

  A section ends at the next known heading. Split jobs on lines containing a date range (`/(19|20)\d{2}/` with `-`, `–` or `present`). Find the phone number with `/\+?\d[\d\s-]{8,14}\d/`. Mark guesses 'low' confidence unless the heading was found. In `detectAndParse`, slice to `MAX_PARSE_CHARS` first, and merge `parseResumeSections` into results for the `'text'` and `'linkedin-pdf'` sources. Existing `profileParser.test.ts` must still pass.
- [ ] **Step 4: Run the tests.** Run: `npx vitest run src/lib`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(import): read jobs, certifications, projects, achievements and phone from resumes"`

### Task 4: Writing helper

**Files:**
- Create: `src/lib/writingAssist.ts`, `src/lib/writingAssist.test.ts`, `src/components/WritingAssist.tsx`
- Modify:
  - `src/pages/StudentProfile.tsx`: headline input and experience description inputs
  - `src/pages/ProfessionalProfile.tsx`: bio textarea

**Interfaces:**
- Produces:
  - `type AssistAction = 'improve' | 'grammar' | 'professional' | 'concise'`
  - `assist(text: string, action: AssistAction, opts?: { maxLength?: number }): string`
  - `<WritingAssist value={string} onApply={(next: string) => void} maxLength?={number} />`: a small ghost button "Improve" opening a menu of the 4 actions, then a preview popover with "Use" and "Cancel". It is disabled when `value.trim().length < 3`.

- [ ] **Step 1: Write failing tests:**
  - `assist('i  worked on the the payments app', 'grammar')` gives `'I worked on the payments app.'`
  - `assist('i worked on the payments app', 'improve')` gives `'I built the payments app.'`
  - `assist('Basically I am really super passionate about coding!!! 🚀', 'professional')` contains neither '🚀' nor '!!!', and does not contain 'Basically' or 'super'.
  - `assist('In order to deliver results, I led a team of five people.', 'concise')` starts with `'To deliver results'`.
  - `assist('x'.repeat(300) + '. End.', 'concise', { maxLength: 120 }).length` is at most 120.
  - The no-invention check: for each action over 10 sample sentences, every word in the output is either in the input or in the exported `VERB_SWAPS` values or `CASUAL_SWAPS` values.
  - Empty input returns '' for every action.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/lib/writingAssist.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the pure rules, then the component, then wire it beside the listed fields. `onApply` sets the field's existing state, and nothing saves automatically.
- [ ] **Step 4: Run the tests.** Run: `npx vitest run src/lib/writingAssist.test.ts` and `npx eslint src --quiet`. Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(profile): free writing helper for headline, bio and experience"`

### Task 5: Import draft autosave

**Files:**
- Create: `src/lib/importDraft.ts`, `src/lib/importDraft.test.ts`

**Interfaces:**
- Produces:
  - `interface ImportDraft { savedAt: number; mode: ImportMode; parsed: ParsedProfile; fields: Array<{ key: string; value: string; choice: 'keep' | 'replace' | 'new' }> }`
  - `saveDraft(userId: string, d: ImportDraft): void`
  - `loadDraft(userId: string, now: number): ImportDraft | null`, which returns null and deletes the draft if older than `DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000`
  - `clearDraft(userId: string): void`
  - `type ImportMode = 'pdf' | 'text' | 'linkedin' | 'line'`, which SmartFill imports from here

- [ ] **Step 1: Write failing tests:**
  - A draft round-trips.
  - An 8-day-old draft loads as null and its key is removed.
  - Corrupt JSON loads as null.
  - Drafts for user A are not visible to user B.
  - Storage errors don't throw.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/lib/importDraft.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Same command. Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(import): keep unfinished imports on the device for 7 days"`

### Task 6: Extend SmartFill

**Files:**
- Modify: `src/components/SmartFill.tsx`
- Create: `src/components/SmartFill.test.tsx` (React Testing Library, as used by existing `*.test.tsx`)

**Interfaces:**
- Consumes: `extractResumeText`, `validateResumeFile` and `RESUME_ACCEPT` (Task 2); `ParsedProfile` sections plus `mergeExperience` and `mergeStrings` (Task 3); `WritingAssist` (Task 4); `saveDraft`, `loadDraft`, `clearDraft` and `ImportMode` (Task 5)
- Produces: `SmartFillProps` gains `initialMode?: ImportMode` and `onSaved?: () => void`. The internal mode type becomes `ImportMode`. `'linkedin'` shows the paste box plus the PDF upload, with two lines on how to export: "On LinkedIn, open your profile → More → Save to PDF, then upload it here. Or copy your About and Experience sections and paste them below."

- [ ] **Step 1: Write failing component tests:**
  - Save is disabled until the accuracy checkbox is ticked.
  - With an existing headline and a low-confidence imported headline, the field's default choice is 'keep'.
  - `initialMode='linkedin'` renders the LinkedIn instructions text.
  - When a draft exists, "Continue where you left off" is shown, and clicking it restores the fields.
  - Parsing text with no fields shows the exact no-result copy from Global Constraints.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/components/SmartFill.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement:**
  - The file input uses `RESUME_ACCEPT` and `extractResumeText`.
  - New review rows for experiences, certifications, projects, achievements (job seeker) and phone (professional). These rows are lists with a checkbox per item, on by default for items not already present.
  - Save maps to `StudentProfile.experience`, `projects`, `certifications` and `achievements` through `mergeExperience` and `mergeStrings`, and to the professional `phone`. A job seeker never gets phone or summary rows.
  - The accuracy checkbox gates Save.
  - The "Also use this file as my resume" checkbox (job seekers who uploaded a file, on by default) calls `uploadResume(user.id, file)`, then `updateStudent({ resumeFile: { name, size: formatted, date: today, url } })`, using the same shape StudentProfile's resume upload writes today.
  - `WritingAssist` beside the headline and summary review inputs.
  - The draft autosaves on every field change (debounced 500 ms) and is cleared on successful save or "Discard".
  - The professional final step: an openPositions chip input pre-filled with the imported job title, and a one-line referralPolicy with placeholder "e.g. I refer people with 2+ years in backend roles". A "Skip for now" button. Saves via `updateProfessional`.
  - `onSaved()` is called after a successful save.
  - The scanned-PDF and no-text results show the existing message plus a "Paste the text instead" button that switches mode to 'text'.
- [ ] **Step 4: Run the checks.** Run: `npx vitest run` and `npx tsc -p tsconfig.app.json --noEmit`. Expected: all pass.
- [ ] **Step 5: Screenshot check.** Open SmartFill from the profile page's existing Import button on phone and desktop, as student and as professional, with `$S/shots.mjs` (`CLICK` on the Import button). Expected: no overflow (MEASURE=1 prints nothing) and the new rows are visible.
- [ ] **Step 6: Commit.** `git commit -m "feat(import): Word files, all jobs, certifications, projects, review confirmation and autosave"`

### Task 7: Share "Is this you?" logic

**Files:**
- Create: `src/hooks/useConfirmCard.ts`
- Modify: `src/components/IsThisYouCard.tsx`

**Interfaces:**
- Produces: `useConfirmCard(): { pending: boolean; name: string; companyGuess: string | null; confirm: () => Promise<void>; dismiss: () => void }`. It wraps the existing `dr_confirm_pending` / `dr_confirm_done` logic unchanged. `IsThisYouCard` renders only when `role === 'recruiter'` (the panel covers the other roles).

- [ ] **Step 1: Write failing tests** in `src/hooks/useConfirmCard.test.ts`:
  - With `dr_confirm_pending='1'` and no done flag, `pending` is true.
  - After `dismiss()`, `dr_confirm_done` is `'1'` and `pending` is false.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Move the logic into the hook,** with the card using it and keeping identical markup for recruiters.
- [ ] **Step 4: Run the checks.** Run: `npx vitest run` and the login pixel test `npx playwright test -c playwright.visual.config.ts`. Expected: pass, 5/5.
- [ ] **Step 5: Commit.** `git commit -m "refactor(onboarding): share the Is-this-you logic so the welcome panel can use it"`

### Task 8: Welcome panel

**Files:**
- Create: `src/components/WelcomePanel.tsx`
- Modify:
  - `src/components/layout.tsx` (mount `<WelcomePanel />` once next to `<IsThisYouCard />` at lines 275 and 291, in both layouts)
  - `src/components/OnboardingChecklist.tsx` (a "Fill from resume or LinkedIn" button that opens `SmartFill` when the role is student or professional)

**Interfaces:**
- Consumes: `useOnboardingData`, `shouldShowWelcome`, `essentialsMissing`, `readWelcomeState`, `writeWelcomeState` and `snooze` (Task 1); `SmartFill` with `initialMode` and `onSaved` (Task 6); `useConfirmCard` (Task 7)

- [ ] **Step 1: Write failing tests** in `src/components/WelcomePanel.test.tsx`, with `useOnboardingData` mocked and fake timers:
  - An incomplete student sees nothing at 1,000 ms and the title "Let's finish your profile" at 1,500 ms.
  - "Maybe later" closes the panel and writes `snoozedUntil` about 3 days ahead.
  - Opening the panel increments `shownCount` once.
  - When `useConfirmCard().pending` is true, the "Is this you?" section renders above the options.
  - When essentials go from missing to complete while mounted, the toast "You're all set. Your profile is ready for referrals." fires once.
  - A complete profile renders nothing.
- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run src/components/WelcomePanel.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement:**
  - Use the shadcn `Sheet`: `side="bottom"` below 768 px and `side="right"` (`sm:max-w-[420px]`) above.
  - It shows the role-specific subtitle and the percentage from `onboardingFor`.
  - Options open `SmartFill` with `initialMode` `'pdf'`, `'text'` or `'linkedin'`. "Fill it in myself" navigates to `/job-seeker/profile` or `/professional/profile`.
  - The panel closes while SmartFill is open.
  - Don't open while any `[role=dialog]` is already in the document.
  - The checklist button opens `SmartFill` directly.
- [ ] **Step 4: Run the checks.** Run: `npx vitest run`, `npx eslint src api --quiet` and `npx tsc -p tsconfig.app.json --noEmit`. Expected: pass.
- [ ] **Step 5: Screenshot check.** Clear `dr_welcome_*` and take phone and desktop shots of `/job-seeker/dashboard` and `/professional/dashboard`, waiting 2 s (the student and professional test accounts are incomplete). Expected: the panel is visible, with no overflow. Click "Maybe later", reload, and expect no panel.
- [ ] **Step 6: Commit.** `git commit -m "feat(welcome): welcome panel offers profile import after people enter the app"`

### Task 9: Release checks

- [ ] **Step 1: Run the checks.** Run `npx vitest run`, `npx eslint src api --quiet`, `npm run build`, the login pixel test (`npx playwright test -c playwright.visual.config.ts`, expected 5/5), the PWA test (`npx playwright test -c playwright.pwa.config.ts`, expected 5/5) and the full sweep with `VPS=phone,desktop` (expected: only the known admin/settings `announcements` 400).
- [ ] **Step 2: Push** the `premium` branch. Do not merge to main: deploying needs the owner's explicit go-ahead.
