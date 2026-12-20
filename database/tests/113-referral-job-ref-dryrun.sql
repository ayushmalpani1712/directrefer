DO $t$
DECLARE v_id uuid; v_req uuid; v_out text := ''; v_bad text;
BEGIN
  ALTER TABLE public.referrals ADD COLUMN job_ref text;
  ALTER TABLE public.referrals ADD CONSTRAINT referrals_job_ref_check
    CHECK (job_ref IS NULL OR job_ref ~ '^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,39}$');

  SELECT id, requester_id INTO v_id, v_req FROM public.referrals WHERE status = 'pending' LIMIT 1;
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.referrals WHERE job_ref IS NOT NULL) = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'old requests have no job ID; ';

  UPDATE public.referrals SET job_ref = 'REQ-12345' WHERE id = v_id;
  v_out := v_out || 'ok   a normal job ID is stored; ';

  FOREACH v_bad IN ARRAY ARRAY['<b>1</b>', '-123', repeat('A', 41), ''] LOOP
    BEGIN
      UPDATE public.referrals SET job_ref = v_bad WHERE id = v_id;
      v_out := v_out || 'FAIL bad value stored (' || left(v_bad, 8) || '); ';
    EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   bad value refused (' || left(v_bad, 8) || '); ';
    END;
  END LOOP;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_req, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_req::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.referrals SET job_ref = 'CHANGED-1' WHERE id = v_id;
    v_out := v_out || 'FAIL job ID changed after sending; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   job ID cannot be changed after sending (' || SQLSTATE || '); ';
  END;
  RESET ROLE;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
