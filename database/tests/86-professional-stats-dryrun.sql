DO $test$
DECLARE
  v_s uuid; v_p uuid; v_out text := ''; v_n int; v_r record; v_ids uuid[] := '{}'; v_id uuid; i int;
BEGIN
  SELECT count(*) INTO v_n FROM referrals WHERE responded_at IS NOT NULL;
  v_out := v_out || E'\ninfo past requests with a known reply time: ' || v_n;
  SELECT count(*) FILTER (WHERE response_rate IS NOT NULL) rr, count(*) FILTER (WHERE avg_reply_hours IS NOT NULL) ah,
         count(*) FILTER (WHERE success_rate IS NOT NULL) sr, count(*) FILTER (WHERE rating IS NOT NULL) rt, count(*) total
    INTO v_r FROM profiles_professional;
  v_out := v_out || E'\ninfo professionals with real numbers now: response ' || v_r.rr || ', reply time ' || v_r.ah || ', success ' || v_r.sr || ', rating ' || v_r.rt || ' of ' || v_r.total;
  SELECT count(*) INTO v_n FROM profiles_professional WHERE avg_reply_hours = 24;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   made-up 24h reply time gone' ELSE 'FAIL 24h default still shown for ' || v_n END;
  SELECT count(*) INTO v_n FROM trust_scores t JOIN profiles_professional p ON p.user_id = t.user_id WHERE t.score IS NULL;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   every professional still has a trust score' ELSE 'FAIL trust missing for ' || v_n END;

  SELECT u.id INTO v_s FROM users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL ORDER BY u.created_at LIMIT 1;
  SELECT pp.user_id INTO v_p FROM profiles_professional pp JOIN users u ON u.id = pp.user_id
   WHERE u.role = 'professional' AND u.deleted_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM referrals r WHERE r.professional_id = pp.user_id)
   ORDER BY u.created_at LIMIT 1;
  IF v_p IS NULL THEN RAISE EXCEPTION 'RESULTS: no professional without history to test on'; END IF;

  FOR i IN 1..4 LOOP
    INSERT INTO referrals (requester_id, professional_id, job_title, created_at) VALUES (v_s, v_p, '[E2E_TEST] stats ' || i, now() - interval '20 hours') RETURNING id INTO v_id;
    v_ids := v_ids || v_id;
  END LOOP;
  UPDATE referrals SET created_at = now() - interval '20 hours' WHERE id = ANY (v_ids);
  SELECT response_rate, avg_reply_hours, success_rate INTO v_r FROM profiles_professional WHERE user_id = v_p;
  v_out := v_out || E'\n' || CASE WHEN v_r.response_rate IS NULL AND v_r.avg_reply_hours IS NULL THEN 'ok   no replies yet shows as new, not 0%' ELSE 'FAIL new professional shows numbers' END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_p::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN UPDATE referrals SET responded_at = now() - interval '19 hours' WHERE id = v_ids[1]; v_out := v_out || E'\nFAIL professional set own reply time'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   professional cannot fake a reply time (' || SQLSTATE || ')'; END;
  UPDATE referrals SET status = 'accepted', pipeline_stage = 'accepted', progress = 75 WHERE id = v_ids[1];
  UPDATE referrals SET status = 'accepted', pipeline_stage = 'accepted', progress = 75 WHERE id = v_ids[2];
  UPDATE referrals SET status = 'rejected', pipeline_stage = 'closed', progress = 0 WHERE id = v_ids[3];
  EXECUTE 'RESET ROLE';

  SELECT count(*) INTO v_n FROM referrals WHERE id = ANY (v_ids[1:3]) AND responded_at IS NOT NULL;
  v_out := v_out || E'\n' || CASE WHEN v_n = 3 THEN 'ok   accept and decline record the reply time' ELSE 'FAIL reply time recorded on ' || v_n || ' of 3' END;
  SELECT response_rate, avg_reply_hours, success_rate INTO v_r FROM profiles_professional WHERE user_id = v_p;
  v_out := v_out || E'\n' || CASE WHEN v_r.response_rate = 100 AND v_r.avg_reply_hours BETWEEN 19.5 AND 20.5 THEN 'ok   3 replies: 100% response, about 20h reply time' ELSE 'FAIL got response ' || coalesce(v_r.response_rate::text, 'null') || ', hours ' || coalesce(v_r.avg_reply_hours::text, 'null') END;
  v_out := v_out || E'\n' || CASE WHEN v_r.success_rate IS NULL THEN 'ok   success rate waits for 3 accepted requests' ELSE 'FAIL success rate shown too early' END;

  UPDATE referrals SET status = 'expired', pipeline_stage = 'expired', progress = 0 WHERE id = v_ids[4];
  SELECT response_rate INTO v_r FROM profiles_professional WHERE user_id = v_p;
  v_out := v_out || E'\n' || CASE WHEN v_r.response_rate = 75 THEN 'ok   an unanswered expired request lowers response to 75%' ELSE 'FAIL after expiry response ' || coalesce(v_r.response_rate::text, 'null') END;

  UPDATE referrals SET status = 'referral_submitted', pipeline_stage = 'referral_submitted', progress = 85 WHERE id = v_ids[1];
  INSERT INTO referrals (requester_id, professional_id, job_title, status) VALUES (v_s, v_p, '[E2E_TEST] stats 5', 'pending') RETURNING id INTO v_id;
  UPDATE referrals SET status = 'accepted', pipeline_stage = 'accepted' WHERE id = v_id;
  SELECT success_rate INTO v_r FROM profiles_professional WHERE user_id = v_p;
  v_out := v_out || E'\n' || CASE WHEN v_r.success_rate = 33 THEN 'ok   1 of 3 accepted submitted: 33% success' ELSE 'FAIL success ' || coalesce(v_r.success_rate::text, 'null') END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_s, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_s::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO reviews (reviewer_id, professional_id, rating, text) VALUES (v_s, v_p, 4, '[E2E_TEST]');
  EXECUTE 'RESET ROLE';
  SELECT rating, review_count INTO v_r FROM profiles_professional WHERE user_id = v_p;
  v_out := v_out || E'\n' || CASE WHEN v_r.rating = 4.0 AND v_r.review_count = 1 THEN 'ok   a real review sets rating 4.0 from 1 review' ELSE 'FAIL rating ' || coalesce(v_r.rating::text, 'null') || ' count ' || v_r.review_count END;

  SELECT count(*) INTO v_n FROM trust_scores WHERE user_id = v_p AND score IS NOT NULL;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   trust score recalculated with real stats' ELSE 'FAIL trust missing' END;

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
