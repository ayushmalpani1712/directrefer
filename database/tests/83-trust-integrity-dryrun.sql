DO $test$
DECLARE
  v_s uuid; v_p uuid; v_o uuid; v_ref uuid; v_out text := ''; v_n int; v_txt text; v_b boolean; v_num numeric;
BEGIN
  SELECT u.id INTO v_s FROM users u WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM users a WHERE a.id = u.id AND a.role = 'admin') ORDER BY u.created_at LIMIT 1;
  SELECT pp.user_id INTO v_p FROM profiles_professional pp JOIN users u ON u.id = pp.user_id
   WHERE u.role = 'professional' AND u.deleted_at IS NULL AND pp.open_for_referrals AND public.referral_slots_used(pp.user_id) < coalesce(pp.referral_capacity, 5)
   ORDER BY u.created_at LIMIT 1;
  SELECT u.id INTO v_o FROM users u WHERE u.role = 'job_seeker' AND u.id <> v_s AND u.deleted_at IS NULL LIMIT 1;
  IF v_s IS NULL OR v_p IS NULL OR v_o IS NULL THEN RAISE EXCEPTION 'RESULTS: no test users found'; END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_s, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_s::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  BEGIN UPDATE users SET verified = NOT coalesce(verified, false) WHERE id = v_s; v_out := v_out || E'\nFAIL seeker self-verify allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker self-verify blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE users SET referral_priority = true WHERE id = v_s; v_out := v_out || E'\nFAIL seeker priority allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker priority blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE users SET status = 'suspended' WHERE id = v_s; v_out := v_out || E'\nFAIL seeker suspend-flip allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker suspend-flip blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE users SET full_name = full_name WHERE id = v_s; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   seeker normal profile edit works' ELSE 'FAIL seeker normal edit hit 0 rows' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL seeker normal edit blocked: ' || SQLERRM; END;

  BEGIN
    INSERT INTO trust_scores (user_id, score) VALUES (v_s, 100) ON CONFLICT (user_id) DO UPDATE SET score = 100;
    SELECT score INTO v_num FROM trust_scores WHERE user_id = v_s;
    v_out := v_out || E'\n' || CASE WHEN coalesce(v_num, 0) < 100 THEN 'ok   seeker trust score 100 ignored' ELSE 'FAIL seeker trust score became 100' END;
  EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker trust write refused (' || SQLSTATE || ')'; END;

  BEGIN
    INSERT INTO screening_attempts (candidate_id, score, max_score, passed, evidence) VALUES (v_s, 100, 100, true, '{}'::jsonb) RETURNING passed, score, quality_tier INTO v_b, v_num, v_txt;
    v_out := v_out || E'\n' || CASE WHEN v_b = false AND v_num IS NULL AND v_txt IS DISTINCT FROM 'premium' THEN 'ok   seeker self-pass screening stored as pending' ELSE 'FAIL seeker self-pass screening kept' END;
  EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL seeker screening insert errored: ' || SQLERRM; END;

  BEGIN UPDATE profiles_job_seeker SET quality_tier = 'premium' WHERE user_id = v_s; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   seeker has no profile row (skipped)' ELSE 'FAIL seeker quality tier write allowed' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker quality tier blocked (' || SQLSTATE || ')'; END;

  BEGIN INSERT INTO referrals (requester_id, professional_id, job_title, status) VALUES (v_s, v_s, '[E2E_TEST] guard', 'pending'); v_out := v_out || E'\nFAIL self-referral allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   self-referral blocked (' || SQLSTATE || ')'; END;
  BEGIN INSERT INTO referrals (requester_id, professional_id, job_title, status) VALUES (v_s, v_o, '[E2E_TEST] guard', 'pending'); v_out := v_out || E'\nFAIL referral to non-professional allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   referral to non-professional blocked (' || SQLSTATE || ')'; END;
  BEGIN
    INSERT INTO referrals (requester_id, professional_id, job_title, status, progress) VALUES (v_s, v_p, '[E2E_TEST] guard', 'accepted', 100) RETURNING id, status::text INTO v_ref, v_txt;
    v_out := v_out || E'\n' || CASE WHEN v_txt = 'pending' THEN 'ok   pre-accepted referral stored as pending' ELSE 'FAIL referral kept status ' || v_txt END;
  EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL normal referral request errored: ' || SQLERRM; END;
  BEGIN INSERT INTO referrals (requester_id, professional_id, job_title) VALUES (v_s, v_p, '  [e2e_test] GUARD '); v_out := v_out || E'\nFAIL duplicate title variant allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   duplicate title variant blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE referrals SET status = 'accepted' WHERE id = v_ref; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   seeker self-accept matched no rows' ELSE 'FAIL seeker self-accepted' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker self-accept blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE referrals SET job_title = 'x' WHERE id = v_ref; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   seeker edit title matched no rows' ELSE 'FAIL seeker edited title' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker edit title blocked (' || SQLSTATE || ')'; END;
  BEGIN INSERT INTO reviews (reviewer_id, professional_id, rating) VALUES (v_s, v_p, 1); v_out := v_out || E'\nFAIL review without accepted referral allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   review without accepted referral blocked (' || SQLSTATE || ')'; END;
  BEGIN INSERT INTO vouches (professional_id, vouched_by) VALUES (v_s, v_s); v_out := v_out || E'\nFAIL self-vouch allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   self-vouch blocked (' || SQLSTATE || ')'; END;

  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_p::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  BEGIN UPDATE profiles_professional SET rating = 5 WHERE user_id = v_p; v_out := v_out || E'\nFAIL pro self-rating allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro self-rating blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE profiles_professional SET avg_reply_hours = 1 WHERE user_id = v_p; v_out := v_out || E'\nFAIL pro reply-time write allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro reply-time blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE profiles_professional SET referral_capacity = 500 WHERE user_id = v_p; v_out := v_out || E'\nFAIL pro capacity 500 allowed'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro capacity 500 blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE profiles_professional SET company_name = company_name WHERE user_id = v_p; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   pro normal profile edit works' ELSE 'FAIL pro normal edit hit 0 rows' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL pro normal edit blocked: ' || SQLERRM; END;
  BEGIN UPDATE referrals SET requester_id = v_o WHERE id = v_ref; v_out := v_out || E'\nFAIL pro changed requester'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro change requester blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE referrals SET status = 'application_submitted' WHERE id = v_ref; v_out := v_out || E'\nFAIL pro skipped to application_submitted'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro status skip blocked (' || SQLSTATE || ')'; END;
  BEGIN UPDATE referrals SET status = 'pending', pipeline_stage = 'under_review', progress = 35 WHERE id = v_ref; SELECT pipeline_stage INTO v_txt FROM referrals WHERE id = v_ref; v_out := v_out || E'\n' || CASE WHEN v_txt = 'under_review' THEN 'ok   pro mark under review works' ELSE 'FAIL under review not saved' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL pro under review blocked: ' || SQLERRM; END;
  BEGIN UPDATE referrals SET status = 'accepted', pipeline_stage = 'accepted', progress = 75 WHERE id = v_ref AND status IN ('pending'); SELECT status::text, progress INTO v_txt, v_n FROM referrals WHERE id = v_ref; v_out := v_out || E'\n' || CASE WHEN v_txt = 'accepted' AND v_n = 75 THEN 'ok   pro accept works' ELSE 'FAIL accept gave ' || v_txt END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nFAIL pro accept blocked: ' || SQLERRM; END;
  BEGIN
    INSERT INTO referral_incentives (referral_id, professional_id, incentive_type, amount, status) VALUES (v_ref, v_p, 'points', 10, 'paid') RETURNING status INTO v_txt;
    v_out := v_out || E'\n' || CASE WHEN v_txt = 'pending' THEN 'ok   self-paid incentive stored as pending' ELSE 'FAIL incentive kept ' || v_txt END;
  EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nnote incentive insert errored: ' || SQLERRM; END;
  BEGIN UPDATE referral_incentives SET status = 'approved' WHERE professional_id = v_p; GET DIAGNOSTICS v_n = ROW_COUNT; v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   pro approve incentive matched no rows' ELSE 'FAIL pro approved incentive' END; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   pro approve incentive blocked (' || SQLSTATE || ')'; END;

  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_s, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_s::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN UPDATE referrals SET status = 'expired' WHERE id = v_ref; v_out := v_out || E'\nFAIL seeker withdrew after accept'; EXCEPTION WHEN OTHERS THEN v_out := v_out || E'\nok   seeker withdraw after accept blocked (' || SQLSTATE || ')'; END;
  BEGIN
    INSERT INTO reviews (reviewer_id, professional_id, rating, text) VALUES (v_s, v_p, 5, '[E2E_TEST]');
    v_out := v_out || E'\nok   review after real accept works';
  EXCEPTION WHEN unique_violation THEN v_out := v_out || E'\nok   review after accept reached the one-per-pair rule';
            WHEN OTHERS THEN v_out := v_out || E'\nnote review after accept: ' || SQLERRM; END;

  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
