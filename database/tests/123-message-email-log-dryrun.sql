DO $t$
DECLARE
  v_out text := '';
  v_before bigint; v_n bigint;
BEGIN
  SELECT count(*) INTO v_before FROM public.email_log;

  ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
  ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
    CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message'));
  CREATE INDEX IF NOT EXISTS email_log_recipient_recent ON public.email_log (recipient_id, created_at DESC);

  SELECT count(*) INTO v_n FROM public.email_log;
  v_out := v_out || CASE WHEN v_n = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'every old email record still fits the rule (' || v_n || '); ';
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('new_message', 'dryrun:message:1', 'pending');
    v_out := v_out || 'ok   a message email can be recorded; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL message email record raised (' || SQLERRM || '); ';
  END;
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('new_message', 'dryrun:message:1', 'pending');
    v_out := v_out || 'FAIL the same message could be recorded twice; ';
  EXCEPTION WHEN unique_violation THEN v_out := v_out || 'ok   the same message cannot be recorded twice; ';
  END;
  BEGIN
    INSERT INTO public.email_log (template, dedupe_key, status) VALUES ('made_up', 'dryrun:x', 'pending');
    v_out := v_out || 'FAIL an unknown email type was accepted; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   unknown email types are still refused; ';
  END;
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT count(*) INTO v_n FROM public.email_log;
    v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'members still cannot read the email records; ';
  EXCEPTION WHEN insufficient_privilege THEN v_out := v_out || 'ok   members still cannot read the email records; ';
  END;
  RESET ROLE;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
