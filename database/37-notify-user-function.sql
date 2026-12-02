-- ============================================================================
-- 37 FIX — public.notify_user() SECURITY DEFINER function  (audit C8)
-- ============================================================================
-- Run ONLY after 37-notify-user-preflight.sql has been pasted and reviewed.
-- Idempotent: CREATE OR REPLACE. Does not touch any policy, grant on tables,
-- or table data.
--
-- PERMISSION MODEL (what the caller is allowed to do):
--   1. p_user_id = auth.uid()            -> allowed (self-notification; the
--      existing own-row RLS already allowed this anyway).
--   2. p_user_id <> auth.uid()           -> allowed ONLY when
--      a. entity_type = 'referral' AND entity_id is given, AND
--      b. that referral exists, AND
--      c. the CALLER is its requester_id or professional_id, AND
--      d. the RECIPIENT is its requester_id or professional_id.
--      Anything else RAISEs — deny by default, so the function can never be
--      used to push arbitrary rows at arbitrary users.
--   RLS INSERT policy on notifications is untouched: direct cross-user INSERTs
--   keep failing with 403 exactly as before.
--
-- Client call sites switched to it (see report):
--   src/context/AppContext.tsx:1159  referral created      -> professional
--   src/context/AppContext.tsx:1229  referral status/accept-> requester
--   src/context/AppContext.tsx:1340  referral submitted    -> requester
--   src/context/AppContext.tsx:1397  application status    -> professional
--   src/lib/v2/api.ts:169            notifyStateChange helper (no callers yet)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.notify_user(
  p_user_id     uuid,
  p_type        text,
  p_title       text,
  p_description text DEFAULT NULL,
  p_entity_type text DEFAULT NULL,
  p_entity_id    uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_requester   uuid;
  v_professional uuid;
  v_id          uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_user_id IS NULL OR p_type IS NULL OR p_title IS NULL THEN
    RAISE EXCEPTION 'user_id, type and title are required';
  END IF;

  -- cross-user delivery: only referral-scoped, caller + recipient must both
  -- be parties to that referral
  IF p_user_id <> v_uid THEN
    IF p_entity_type IS DISTINCT FROM 'referral' OR p_entity_id IS NULL THEN
      RAISE EXCEPTION 'Cross-user notifications require entity_type=''referral'' and the referral id';
    END IF;
    SELECT r.requester_id, r.professional_id
      INTO v_requester, v_professional
      FROM public.referrals r
     WHERE r.id = p_entity_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referral % not found', p_entity_id;
    END IF;
    IF v_uid NOT IN (v_requester, v_professional) THEN
      RAISE EXCEPTION 'Caller is not a party to referral %', p_entity_id;
    END IF;
    IF p_user_id NOT IN (v_requester, v_professional) THEN
      RAISE EXCEPTION 'Recipient is not a party to referral %', p_entity_id;
    END IF;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, description, entity_type, entity_id)
  VALUES (p_user_id, p_type, p_title, p_description, p_entity_type, p_entity_id)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- Execute only for signed-in users (PUBLIC/anonymous lose the default grant)
REVOKE ALL ON FUNCTION public.notify_user(uuid, text, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_user(uuid, text, text, text, text, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
