-- ============================================================================
-- 54 E-GAP EVIDENCE — E1 / E4 / E6 / F1 outcomes returned as a RESULT GRID
-- ============================================================================
-- WHY: file 52's T section reports these four guards only via RAISE NOTICE,
--   which the current Supabase SQL editor does not display, and two of them
--   are unreachable through natural data:
--     E1  unauthenticated request — the grant (REVOKE ... FROM anon) answers
--         before the function body, so the in-function check never runs for
--         PostgREST callers; proven here by calling the function directly
--         with NO jwt claims (auth.uid() IS NULL).
--     E4  duplicate-pending — in file 52's T4.2 the same-role check (E3)
--         preempts it (recruiter asking for 'recruiter'), so E4 never fired;
--         proven here by fabricating a pending row, then asking for a
--         DIFFERENT role (E3 passes, E4 must answer).
--     E6  active-application gate — the only live application belongs to the
--         student, who is always blocked by E5 first, and the recruiter has
--         none; proven here by cloning the live application row onto the
--         recruiter (0 open referrals → E5 passes → E6 must answer).
--     F1  approve of a non-existent request — needs admin claims; proven here
--         with a nil uuid.
--   Each outcome is written to a session-local temp table and returned as
--   ONE result set with the zero-residue proof, same display path as T6.
--
-- SAFETY: every fabricated row (pending request, application clone) is deleted
--   inside this file; no organic row is touched — the recruiter has ZERO
--   organic applications and ZERO organic requests (file 52 T4.5/T6-state
--   proved both), so the cleanup filters cannot match anything else.
--   Roles are never changed by this file.
--
-- EXPECTED RESULT (one grid, 5 rows):
--   E1       PASS: authentication required
--   E4       PASS: a role change request is already pending — wait for it to
--            be reviewed
--   E6       PASS: you have 1 active application(s) — they must reach a
--            terminal state before a role change
--   F1       PASS: role change request 00000000-0000-0000-0000-000000000000
--            not found
--   residue  student=job_seeker, recruiter=recruiter, requests=0,
--            recruiter_apps=0
--   Anything FAIL/missing = report it as-is.
--
-- DEPENDENCY: run AFTER file 52 (creates the RPCs). Idempotent.
-- ============================================================================

RESET request.jwt.claims;
RESET role;

CREATE TEMP TABLE IF NOT EXISTS t_evidence (test text, outcome text);
TRUNCATE t_evidence;

-- ── E1. in-function unauthenticated check (no jwt claims → auth.uid() NULL) ─

DO $e1$
BEGIN
  PERFORM public.request_role_change('job_seeker');
  INSERT INTO t_evidence VALUES ('E1', 'FAIL: unauthenticated request was allowed');
EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
  INSERT INTO t_evidence VALUES ('E1', 'PASS: ' || SQLERRM);
END
$e1$;

-- ── E4. duplicate pending request blocked (E3 must NOT be the one answering) ─

INSERT INTO public.role_change_requests (user_id, from_role, to_role, status)
VALUES ('3945d42f-bdd3-4ae6-9792-51a3e4b14754', 'recruiter', 'professional', 'pending');

SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

DO $e4$
BEGIN
  PERFORM public.request_role_change('job_seeker');
  INSERT INTO t_evidence VALUES ('E4', 'FAIL: second pending request allowed');
EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
  INSERT INTO t_evidence VALUES ('E4', 'PASS: ' || SQLERRM);
END
$e4$;

RESET request.jwt.claims;

-- cleanup: remove the fabricated pending row (and any FAIL-path extra)
DELETE FROM public.role_change_requests
 WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND status = 'pending';

-- ── E6. active-application gate (clone of the one live application row,
--        columns mirror the app's own insert in src/lib/v2/applications.ts) ─

INSERT INTO public.applications (candidate_id, job_id, resume_url, cover_letter, notes, status)
VALUES ('3945d42f-bdd3-4ae6-9792-51a3e4b14754',
        '738b696a-4cd8-4ed9-bd34-c7d46717a5dc',
        NULL, NULL, NULL, 'submitted');

SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

DO $e6$
BEGIN
  PERFORM public.request_role_change('professional');
  INSERT INTO t_evidence VALUES ('E6', 'FAIL: role change allowed despite an active application');
EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
  INSERT INTO t_evidence VALUES ('E6', 'PASS: ' || SQLERRM);
END
$e6$;

RESET request.jwt.claims;

-- cleanup: the recruiter has no organic applications, so this removes only
-- the clone created above (any FAIL-path duplicate included)
DELETE FROM public.applications
 WHERE candidate_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754';

-- ── F1. admin approve of a request that does not exist ──────────────────────

SET request.jwt.claims = '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}';

DO $f1$
BEGIN
  PERFORM public.approve_role_change('00000000-0000-0000-0000-000000000000');
  INSERT INTO t_evidence VALUES ('F1', 'FAIL: approving a nil request did not raise');
EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
  INSERT INTO t_evidence VALUES ('F1', 'PASS: ' || SQLERRM);
END
$f1$;

RESET request.jwt.claims;

-- ── ONE result set: every evidence row + zero-residue proof ────────────────

SELECT test, outcome FROM t_evidence
UNION ALL
SELECT 'residue',
       'student=' || (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677') ||
       ', recruiter=' || (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754') ||
       ', requests=' || (SELECT count(*) FROM public.role_change_requests) ||
       ', recruiter_apps=' || (SELECT count(*) FROM public.applications
                                WHERE candidate_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754')
ORDER BY test;
