BEGIN;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = p_conversation_id AND v_uid IN (c.user_a_id, c.user_b_id)
  ) THEN
    RETURN 0;
  END IF;
  UPDATE public.messages
     SET is_read = true, read_at = now()
   WHERE conversation_id = p_conversation_id
     AND sender_id <> v_uid
     AND is_read IS NOT TRUE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;

COMMENT ON FUNCTION public.mark_conversation_read(uuid) IS 'Marks the messages the caller received in one of their own conversations as read. Changes only is_read and read_at.';

COMMIT;
