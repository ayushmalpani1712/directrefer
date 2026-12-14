# DirectRefer bug audit (read-only), 2026-12-14

Gates: `tsc -p tsconfig.app.json --noEmit` exit 0 · `eslint src --quiet` exit 0 · `vitest run` 13 files / 124 tests pass.
Note: the "uncommitted" fixes are already committed in 3e4c73a (working tree clean). I reviewed that diff.
Excluded: BUG-001…026 and the PLAN.md problems. Conf = confidence.

## Ranked findings

1. **HIGH: flaw in the BUG-010 fix. The requester RLS policy lets a student rewrite any column of their own referral.** Locations: `database/61-referral-requester-cancel.sql:85-91`, `v2-schema/schema.sql:1161-1167`, `v2-schema/rls-policies.sql:309-315`.
   - USING checks only `requester_id`. WITH CHECK only limits the *new* status to {pending, requested, expired, application_submitted}. Nothing checks the old status or restricts which columns change.
   - Scenario: a student sends a raw PATCH from devtools. They can:
     - set `status=application_submitted, pipeline_stage=closed, progress=100` on a pending referral, skipping the professional;
     - reset a rejected or accepted referral back to `pending`;
     - change `professional_id`/`job_title` to retarget the request, which gets around `idx_no_duplicate_referral` and capacity limits.
   - The client also calls `mark_referral_proven` when a referral reaches application_submitted (db.ts:608), so trust can be inflated.
   - Fix: replace the policy with SECURITY DEFINER RPCs: `cancel_referral(id)` (requires old status in pending/under_review) and `mark_applied(id)` (requires old status referral_submitted). Alternatively, add a BEFORE UPDATE trigger that blocks requester changes to any other column.
   - Conf: high on the SQL; medium on how far trust inflation goes, which depends on the RPC's own guards.

2. **HIGH: flaw in the BUG-020 fix. Screening results notify the recruiter instead of the candidate.** Locations: `src/lib/notifications.ts:170-183`; callers `RecruiterScreening.tsx:131-136, 178`.
   - The function inserts with `user_id = auth user`, which is the reviewing recruiter. The new deep link points at `/job-seeker/screening-results/:jobId`, a route the recruiter can't use.
   - The candidate is never told they passed or failed. The callers also pass the literal `'screening'` as jobTitle, so the text reads "…for screening has been pass."
   - Fix: pass `candidateId` and the real job title, deliver through the `notify_user` RPC, and allow `entity_type='screening'` in that RPC.
   - Conf: high.

3. **HIGH: every referral pipeline write fails silently, and the AppContext rollbacks never run.** The db helpers return `false`/`{error}`/`null` instead of throwing, so the `.catch` blocks never fire:
   - `setRequestStatus`: AppContext.tsx:1279 / db.ts:532-537
   - `submitReferral`: AppContext.tsx:1396 / db.ts:548-556
   - `updateApplicationStatus`: AppContext.tsx:1470 / db.ts:602-615
   - `advancePipelineStage`: AppContext.tsx:1372 / supabase.ts:57-62
   - `sendMessage`: AppContext.tsx:1541-1563 / db.ts:831

   None of these use `.select()`, so a 0-row update hidden by RLS also counts as success (the same class as BUG-010).

   Scenario: a professional clicks Accept with an expired JWT or under an RLS denial. The UI shows Accepted and a success toast (ReferralInbox.tsx:325). Meanwhile `notifyUser`, `recordStateTransition`, `autoAwardOnAcceptance` and NPS all still fire for an accept that never happened. On reload the row reverts. The student's "Applied" button (MyReferrals.tsx:230) is a silent no-op under the current DB policies, and a failed message stays in the thread as if sent.

   Fix: have the helpers return ok only when `.select('id')` returns rows, await them in AppContext, roll back on failure, and fire side effects only after success. UI callers should toast success only on true (ReferralInbox:325, 411, 441, 572, 621; MyReferrals:230). Conf: high.

4. **HIGH: an idle tab signs the user out everywhere, including tabs they are actively using.** Locations: `src/components/SessionTimeout.tsx:64-80, 94-105`; `AuthContext.tsx:317`.
   - Each tab resets its timers only on its own DOM events. The 35-minute logout timer fires without re-reading `dr_last_activity`, and there is no `storage` listener.
   - `supabase.auth.signOut()` defaults to global scope, so it ends every session.
   - Scenario: the user is typing in tab A while tab B sits idle. Tab B signs out at 35 minutes and tab A's unsaved form is lost; combined with #3, the next save fails silently.
   - Fix: when the timer fires, re-read the shared last-activity time and reschedule if it is recent; listen for `storage` events; use `signOut({scope:'local'})` for inactivity logouts.
   - Conf: high.

5. **MEDIUM-HIGH: the Advance button skips the referral state machine.** Locations: `ReferralInbox.tsx:44-55, 524-526`; `AppContext.tsx:1361-1387`; `supabase.ts:57-62`.
   - Advance writes only `pipeline_stage`. Status and progress are not persisted, and no notification is sent even though the toast says "candidate notified".
   - Scenario: a professional advances a new request to the accepted stage without ever clicking Accept. The DB status stays `pending`, and no notification, award or audit entry is created.
   - Advancing an accepted referral to referral_submitted leaves the status `accepted` and the Submit button still visible. The professional can also advance into application_submitted, which is the student's step.
   - Fix: remove Advance, or route each step through `setRequestStatus`/`submitReferral` and persist status and stage together.
   - Conf: high.

6. **MEDIUM: stale screens can resurrect cancelled referrals.** Locations: `AppContext.tsx:637-652` (realtime subscribes only to `requester_id=eq.me` UPDATEs); `db.ts:532-535` (`.eq('id')` with no status precondition).
   - The professional's inbox gets no realtime updates, so new requests and cancellations don't appear until reload.
   - Scenario: a student cancels, then the professional accepts from the stale inbox. The update succeeds because `ref_update_professional` has no WITH CHECK, so the cancelled referral comes back as accepted and the student is notified.
   - A stale student Cancel can likewise overwrite an accepted referral to expired.
   - Fix: add `.in('status', [...])` preconditions with row-count checks, and subscribe to INSERT/UPDATE on `professional_id=eq.me`.
   - Conf: high.

7. **MEDIUM: screening submit ignores insert errors and awards trust before review.** Location: `ScreeningSubmit.tsx:148-161, 178`.
   - The insert `{error}` is never checked, so the user sees a success toast and is navigated on even when every insert returns 403.
   - `onScreeningPassed` adds +5 "Passed screening" on submission, before anyone reviews it, and can repeat every cooldown.
   - Fix: check insert errors; award trust only from the reviewer's pass path, server-side.
   - Conf: high.

8. **MEDIUM: any fetch error wipes the referral and conversation lists.** `fetchReferrals` and `fetchConversations` return `[]` on error (db.ts:388, 455, 676), and callers then call `setRequests([])` / `setConversations([])` (AppContext.tsx:623, 645, 665, 1594-1595).
   - Scenario: a transient network error on a realtime echo empties MyReferrals until reload. After `startConversation`, the Messages deep link opens blank. The `.catch` toast at :645 never runs.
   - Fix: return null or throw on error, and keep the previous state.
   - Conf: high.

9. **MEDIUM: reminder-email dedupe never persists.** Location: `AppContext.tsx:1342-1358`.
   - `changed` is set inside an async `.then` but read synchronously, so localStorage is never written. Every session re-sends reminders for every pending referral older than 3 days, once `/api/send-email` exists.
   - The effect also runs on a professional's own inbox, so they email themselves. `sendEmail` returns false rather than throwing, so the failure toast never fires.
   - Fix: persist inside `.then` only when the send returned true, and limit the loop to the requester's own requests. Better still, move reminders to a server cron.
   - Conf: high.

10. **MEDIUM: two Settings sections falsely confirm saves.**
    - Notification preferences: the `upsertNotifPref` error is ignored and success is toasted regardless, with no rollback (Settings.tsx:496-521). The `loadPrefs` error is ignored too (:402-406).
    - Privacy toggles (`public_profile`, `search_indexing`, `activity_status`) are written only to localStorage and nothing reads them (:484-494, 524-528). The toast says "Settings saved" but nothing changes.
    - Conf: high.

11. **MEDIUM: recruiter actions ignore errors.**
    - Bulk shortlist/reject at `RecruiterJobs.tsx:360-362` ignores `{error}`, updates local state and toasts success. It records no state_history entry and doesn't guard against withdrawn applications.
    - `RecruiterScreening.tsx:105-115` ignores the screening_attempts update error, then shows "Candidate approved" and still moves the application.
    - Conf: high.

12. **MEDIUM: the BUG-005 fix is incomplete.**
    - (a) The project payload is built from the `student.projects` closure when the write is queued, not from the latest state when it runs (AppContext.tsx:901, 956, 962-968).
    - (b) A failed write restores the whole-profile snapshot. If write N fails and N+1 (which already contains N's data) succeeds, the UI and DB diverge, and unrelated optimistic edits are discarded.
    - (c) Skills, certifications, achievements, experience and education (904-946, 971-1025) still have the same unserialized full-array race.
    - (d) `replaceStudentProject` appends when `oldName` is missing and replaces every project with that name (:964).
    - Fix: build the payload inside the queued thunk from `studentSnapshotRef.current`, roll back only the affected field (or re-fetch), and queue all array columns.
    - Conf: medium-high.

13. **MEDIUM: Messages has duplicate-send and phantom-attachment problems.**
    - A failed upload still sends a file message with no URL (Messages.tsx:331-343), so the recipient gets an attachment they can't download.
    - There is no client-side file size limit (:312-329).
    - The draft is cleared only after the awaited server rate-limit check (:302-309), so pressing Enter twice or double-clicking sends the message twice.
    - Conf: high.

14. **LOW-MEDIUM: the referral Send button can double-submit.** Location: `RequestReferral.tsx:155-169`.
    - `sending` is set only after two awaits, and `addRequest` isn't awaited, so the button stays enabled during the round trip. A double-click inserts twice; the second gets a 409 and leaves a phantom row (a different trigger from BUG-012).
    - The daily cap `canSendReferral` (AppContext.tsx:674) is computed but never enforced.
    - Cancelled (expired) rows still occupy `idx_no_duplicate_referral` (schema.sql:630-632), so after a cancel the student can never re-request the same professional and role.
    - Conf: high.

15. **LOW: the open thread keeps counting as unread.** Location: `Messages.tsx:276-278`.
    - `markConversationRead` runs only when `activeId` changes, while realtime increments unread for the open thread (AppContext.tsx:617). The badge grows for the thread being read and the DB `is_read` stays false.
    - Conf: high.

16. **LOW: legacy reversed-pair conversations break lookup.** Location: `db.ts:771-776, 791-795`.
    - The unique constraint is ordered (a,b), so legacy (A,B) and (B,A) rows can both exist. `maybeSingle()` then errors (the error is ignored), the insert hits a 409 and the function returns null: "Failed to start conversation."
    - Fix: use `.order().limit(1)`, plus a unique index on (least, greatest).
    - Conf: medium (depends on the data).

17. **LOW: users get desktop notifications for their own actions.** Location: `AppContext.tsx:647-649`.
    - The realtime UPDATE echo of the student's own cancel fires a "Referral expired / A candidate's referral…" browser notification to that student.
    - Conf: high.

18. **LOW: password minimums are inconsistent.** Settings.tsx:565 and Login.tsx:176 allow 6 characters; ResetPassword.tsx:72 requires 8. Conf: high.

19. **LOW: the Cancel button has no pending state.** MyReferrals.tsx:235 can be clicked twice, and the rollback restores closure-captured fields. Conf: medium.

## Fix-diff review summary (3e4c73a)
- BUG-002: fine.
- BUG-005: partial; see #12.
- BUG-010: the client half is fine, but the DB policy is over-broad (#1). Callers also lack a pending/disabled state (#19).
- BUG-015: works. Legacy reversed duplicates are still a risk (#16).
- BUG-020: entry points are fine, but the notification goes to the wrong user (#2) and submit still ignores errors (#7).
