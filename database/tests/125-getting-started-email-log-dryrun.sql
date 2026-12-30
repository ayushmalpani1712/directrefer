DO $t$
DECLARE
  v_out text := '';
  v_before bigint; v_n bigint;
BEGIN
  SELECT count(*) INTO v_before FROM public.email_log;
  ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
  ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
    CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message', 'request_waiting', 'getting_started'));
  SELECT count(*) INTO v_n FROM public.email_log;
  v_out := v_out || CASE WHEN v_n = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'every old email record still fits the rule (' || v_n || '); ';
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('getting_started', 'dryrun:start:1', 'pending');
    v_out := v_out || 'ok   a getting-started email can be recorded; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL record raised (' || SQLERRM || '); ';
  END;
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('getting_started', 'dryrun:start:1', 'pending');
    v_out := v_out || 'FAIL the same person could be recorded twice; ';
  EXCEPTION WHEN unique_violation THEN v_out := v_out || 'ok   the same person cannot be emailed twice; ';
  END;
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('made_up', 'dryrun:x', 'pending');
    v_out := v_out || 'FAIL an unknown email type was accepted; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   unknown email types are still refused; ';
  END;
  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
