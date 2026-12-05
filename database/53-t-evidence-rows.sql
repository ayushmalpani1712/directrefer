-- ============================================================================
-- 53 T-EVIDENCE AS ROWS — T2b / T4 / T5b outcomes returned as a RESULT GRID
-- ============================================================================
-- WHY: file 52's T section reports results with RAISE NOTICE, but the current
--   Supabase SQL editor does not surface those notice lines anywhere visible
--   (no expandable bar above/below the results grid). Three checks could not
--   be evidenced from the T6 row alone, because their success and their
--   early-exit leave IDENTICAL database state:
--     T2b  second-active-profile branch of trg_*_single
--     T4   admin approve happy path (request → approve → restore)
--     T5b  F3 verification gate (job_seeker → professional needs
--          professional_verified)
--   This file re-runs exactly those three checks, writes each outcome to a
--   session-local temp table, and returns them as ONE result set together
--   with the final-state proof — same display path as T6, which works.
--
-- WHAT IT DOES NOT DO: touch file 52, change schema, or leave residue.
--   Runs entirely as the SQL editor (no SET role): the RPCs are SECURITY
--   DEFINER (auth.uid() comes from request.jwt.claims) and the restore steps
--   need owner rights — same technique as file 52's T4.
--   Everything it mutates is restored inside the file; the last row of the
--   result proves it.
--
-- EXPECTED RESULT (one grid, 8 rows, order as listed):
--   T2b     PASS: single-role: user already has an active profile in
--           profiles_job_seeker — one active profile per user
--   T4.1    PASS: pending request created <uuid>
--   T4.2    PASS: duplicate pending blocked — a role change request is
--           already pending — wait for it to be reviewed
--   T4.3    PASS: admin approve succeeded — role now professional
--   T4.4    post-approve: role=professional, pro_active=true,
--           rec_active=false, request_status=approved
--   T4.5    RESTORED: role=recruiter, rec_active=true, pro_rows=0,
--           requests_for_recruiter=0
--   T5b     PASS: job seeker → professional requires existing verification
--           (professional_verified) first
--   T6-state  student=job_seeker, recruiter=recruiter, requests=0
--   Anything FAIL/UNEXPECTED/BLOCKED/missing = the phase fails, report it.
--
-- DEPENDENCY: run AFTER file 52 (creates role_change_requests and the RPCs).
--   Idempotent: safe to re-run; temp table is recreated each run.
-- ============================================================================

CREATE TEMP TABLE IF NOT EXISTS t_evidence (test text, outcome text);
TRUNCATE t_evidence;

-- ── T2b. second active profile must be refused (role temporarily flipped so
--        the trigger's SECOND check — other-active-profile — is the one that
--        answers; restore is unconditional) ─────────────────────────────────

DO $t2b$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker
                  WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
                    AND deleted_at IS NULL) THEN
    INSERT INTO t_evidence VALUES ('T2b', 'SKIP: student has no active profiles_job_seeker row to collide with');
  ELSE
    PERFORM set_config('app.role_change_approved', 'on', false);
    UPDATE public.users SET role = 'professional'
     WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
    BEGIN
      INSERT INTO public.profiles_professional (user_id)
      VALUES ('824be535-b771-46ad-a04f-ec67033e6677');
      INSERT INTO t_evidence VALUES ('T2b', 'FAIL: second active profile allowed');
      DELETE FROM public.profiles_professional
       WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND deleted_at IS NULL;
    EXCEPTION WHEN insufficient_privilege THEN
      INSERT INTO t_evidence VALUES ('T2b', 'PASS: ' || SQLERRM);
    END;
    UPDATE public.users SET role = 'job_seeker'
     WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
    PERFORM set_config('app.role_change_approved', 'off', false);
  END IF;
END
$t2b$;

-- ── T4. admin approve happy path on e2e-recruiter, then full restore
--        (identical logic to file 52's T4, with checkpoints instead of
--        notices; editor + claims only) ─────────────────────────────────────

SET request.jwt.claims = '{"sub":"3945d42f-bdd3-4ae6-9792-51a3e4b14754","role":"authenticated"}';

DO $t4e$
DECLARE
  v_req uuid;
  v_had_pro_active boolean;
  v_had_pro_archived boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.profiles_professional
                  WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
                    AND deleted_at IS NULL) INTO v_had_pro_active;
  SELECT EXISTS (SELECT 1 FROM public.profiles_professional
                  WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
                    AND deleted_at IS NOT NULL) INTO v_had_pro_archived;

  BEGIN
    v_req := public.request_role_change('professional');
    INSERT INTO t_evidence VALUES ('T4.1', 'PASS: pending request created ' || v_req);
  EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
    INSERT INTO t_evidence VALUES ('T4.1', 'BLOCKED on this account, T4 stops with zero state changed — ' || SQLERRM);
    RETURN;
  END;

  BEGIN
    PERFORM public.request_role_change('recruiter');
    INSERT INTO t_evidence VALUES ('T4.2', 'FAIL: duplicate pending request allowed');
  EXCEPTION WHEN raise_exception THEN
    INSERT INTO t_evidence VALUES ('T4.2', 'PASS: duplicate pending blocked — ' || SQLERRM);
  END;

  PERFORM set_config('request.jwt.claims',
    '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}', false);

  BEGIN
    PERFORM public.approve_role_change(v_req);
    INSERT INTO t_evidence VALUES ('T4.3',
      'PASS: admin approve succeeded — role now ' ||
      (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'));
  EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
    INSERT INTO t_evidence VALUES ('T4.3', 'FAILED: ' || SQLERRM || ' — RPC rolled back; removing the request row');
    DELETE FROM public.role_change_requests WHERE id = v_req;
    RETURN;
  END;

  INSERT INTO t_evidence VALUES ('T4.4',
    'post-approve: role=' ||
    (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754') ||
    ', pro_active=' || EXISTS (SELECT 1 FROM public.profiles_professional
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL) ||
    ', rec_active=' || EXISTS (SELECT 1 FROM public.profiles_recruiter
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL) ||
    ', request_status=' || (SELECT status FROM public.role_change_requests WHERE id = v_req));

  -- ── restore everything (branches match file 52's T4, pre-state from P6) ──
  PERFORM set_config('app.role_change_approved', 'on', false);
  UPDATE public.users SET role = 'recruiter'
   WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754';
  PERFORM set_config('app.role_change_approved', 'off', false);

  IF v_had_pro_active THEN
    NULL;                       -- was already active before (pre-existing dual)
  ELSIF v_had_pro_archived THEN
    UPDATE public.profiles_professional SET deleted_at = now()  -- re-archive
     WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
       AND deleted_at IS NULL;
  ELSE
    DELETE FROM public.profiles_professional                     -- T4-created
     WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
       AND deleted_at IS NULL;
  END IF;

  UPDATE public.profiles_recruiter SET deleted_at = NULL         -- un-archive
   WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'
     AND deleted_at IS NOT NULL;

  DELETE FROM public.role_change_requests WHERE id = v_req;

  INSERT INTO t_evidence VALUES ('T4.5',
    'RESTORED: role=' ||
    (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754') ||
    ', rec_active=' || EXISTS (SELECT 1 FROM public.profiles_recruiter
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754' AND deleted_at IS NULL) ||
    ', pro_rows=' || (SELECT count(*) FROM public.profiles_professional
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754') ||
    ', requests_for_recruiter=' || (SELECT count(*) FROM public.role_change_requests
             WHERE user_id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754'));
END
$t4e$;

RESET request.jwt.claims;

-- ── T5b. F3 gate: admin approve of an UNVERIFIED job seeker → professional
--        must fail. Request fabricated by the editor, exercised, deleted. ──

INSERT INTO public.role_change_requests (user_id, from_role, to_role, status)
VALUES ('824be535-b771-46ad-a04f-ec67033e6677', 'job_seeker', 'professional', 'pending');

SET request.jwt.claims = '{"sub":"df5f77ff-2512-4423-bf27-61ee1383f8ea","role":"authenticated"}';

DO $t5b$
DECLARE
  v_id uuid;
  v_verified boolean;
BEGIN
  SELECT id INTO v_id FROM public.role_change_requests
   WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677' AND status = 'pending'
   ORDER BY created_at DESC LIMIT 1;

  SELECT professional_verified INTO v_verified
    FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';

  IF COALESCE(v_verified, false) THEN
    INSERT INTO t_evidence VALUES ('T5b', 'SKIP: student already has professional_verified=true (gate would not apply)');
  ELSE
    BEGIN
      PERFORM public.approve_role_change(v_id);
      INSERT INTO t_evidence VALUES ('T5b', 'FAIL: unverified job seeker → professional was approved');
      PERFORM set_config('app.role_change_approved', 'on', false);
      UPDATE public.users SET role = 'job_seeker'
       WHERE id = '824be535-b771-46ad-a04f-ec67033e6677';
      PERFORM set_config('app.role_change_approved', 'off', false);
      UPDATE public.profiles_professional SET deleted_at = now()
       WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
         AND deleted_at IS NULL;
    EXCEPTION WHEN raise_exception OR insufficient_privilege THEN
      INSERT INTO t_evidence VALUES ('T5b', 'PASS: ' || SQLERRM);
    END;
  END IF;
END
$t5b$;

RESET request.jwt.claims;

-- remove the fabricated request as the editor (authenticated has no DELETE
-- on this table, by design — that is what file 52 section D proved)
DELETE FROM public.role_change_requests
 WHERE user_id = '824be535-b771-46ad-a04f-ec67033e6677'
   AND from_role = 'job_seeker' AND to_role = 'professional';

-- ── ONE result set: every evidence row + final-state proof ─────────────────

SELECT test, outcome FROM t_evidence
UNION ALL
SELECT 'T6-state',
       'student=' || (SELECT role FROM public.users WHERE id = '824be535-b771-46ad-a04f-ec67033e6677') ||
       ', recruiter=' || (SELECT role FROM public.users WHERE id = '3945d42f-bdd3-4ae6-9792-51a3e4b14754') ||
       ', requests=' || (SELECT count(*) FROM public.role_change_requests)
ORDER BY test;
