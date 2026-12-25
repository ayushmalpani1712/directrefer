DO $t$
DECLARE
  v_conv uuid; v_reader uuid; v_sender uuid; v_outsider uuid;
  v_before integer; v_n integer; v_out text := ''; v_text_before text; v_text_after text;
BEGIN
  CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
  RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $f$
  DECLARE v_uid uuid := auth.uid(); v_count integer := 0;
  BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = p_conversation_id AND v_uid IN (c.user_a_id, c.user_b_id)) THEN RETURN 0; END IF;
    UPDATE public.messages SET is_read = true, read_at = now()
     WHERE conversation_id = p_conversation_id AND sender_id <> v_uid AND is_read IS NOT TRUE;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
  END; $f$;
  REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;

  SELECT m.conversation_id, m.sender_id,
         CASE WHEN c.user_a_id = m.sender_id THEN c.user_b_id ELSE c.user_a_id END
    INTO v_conv, v_sender, v_reader
    FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
   WHERE m.is_read IS NOT TRUE LIMIT 1;
  IF v_conv IS NULL THEN RAISE EXCEPTION 'DRYRUN no unread message to test with'; END IF;
  SELECT id INTO v_outsider FROM public.users WHERE id NOT IN (v_sender, v_reader) LIMIT 1;
  SELECT count(*) INTO v_before FROM public.messages WHERE conversation_id = v_conv AND sender_id = v_sender AND is_read IS NOT TRUE;
  SELECT string_agg(content, '|' ORDER BY id) INTO v_text_before FROM public.messages WHERE conversation_id = v_conv;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_outsider, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_outsider::text, true);
  v_n := public.mark_conversation_read(v_conv);
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'someone outside the chat changes nothing; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_sender, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_sender::text, true);
  v_n := public.mark_conversation_read(v_conv);
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.messages WHERE conversation_id = v_conv AND sender_id = v_sender AND is_read IS NOT TRUE) = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'the sender cannot mark their own messages read; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_reader, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_reader::text, true);
  v_n := public.mark_conversation_read(v_conv);
  v_out := v_out || CASE WHEN v_n = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'the reader marks ' || v_before || ' message(s) read; ';
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.messages WHERE conversation_id = v_conv AND sender_id = v_sender AND (is_read IS NOT TRUE OR read_at IS NULL)) = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'read flag and read time are set; ';
  v_n := public.mark_conversation_read(v_conv);
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a second call changes nothing; ';
  SELECT string_agg(content, '|' ORDER BY id) INTO v_text_after FROM public.messages WHERE conversation_id = v_conv;
  v_out := v_out || CASE WHEN v_text_before IS NOT DISTINCT FROM v_text_after THEN 'ok   ' ELSE 'FAIL ' END || 'message text is untouched; ';

  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
    v_n := public.mark_conversation_read(v_conv);
    v_out := v_out || 'FAIL a signed-out call was accepted; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   a signed-out call is refused (' || SQLSTATE || '); ';
  END;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
