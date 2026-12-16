-- ============================================================================
-- 76. can_vouch and mark_referral_proven: stop failing on the "closed" status
-- ============================================================================
-- PROPOSED, NOT APPLIED. Both functions compare referrals.status (enum
-- referral_status) with the literal 'closed', which is not in the enum, so
-- every call raises 22P02 and returns 400:
--   can_vouch            -> the vouch button never shows (seen on every
--                           signed-in /professionals/:id view)
--   mark_referral_proven -> marking a referral as proven always fails
-- Fix: compare status::text, as request_role_change already does. The only
-- change in each body is that one comparison; everything else is the live
-- definition as of 2026-12-17.
-- Rollback: 76-referral-status-text-compare-rollback.sql (the live bodies).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.can_vouch(p_professional uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_caller UUID := auth.uid();
BEGIN
  IF v_caller IS NULL OR p_professional IS NULL OR v_caller = p_professional THEN
    RETURN false;
  END IF;
  IF EXISTS (SELECT 1 FROM vouches
             WHERE professional_id = p_professional
               AND vouched_by = v_caller
               AND status IN ('active', 'flagged')) THEN
    RETURN false;
  END IF;
  -- Past interaction: accepted/completed referral, conversation, or same company
  IF EXISTS (SELECT 1 FROM referrals
             WHERE professional_id = p_professional
               AND requester_id = v_caller
               AND status::text IN ('accepted', 'referral_submitted', 'application_submitted', 'closed')) THEN
    RETURN true;
  END IF;
  IF EXISTS (SELECT 1 FROM conversations
             WHERE (user_a_id = v_caller AND user_b_id = p_professional)
                OR (user_b_id = v_caller AND user_a_id = p_professional)) THEN
    RETURN true;
  END IF;
  IF EXISTS (
    SELECT 1 FROM profiles_professional me
    WHERE me.user_id = v_caller
      AND EXISTS (SELECT 1 FROM profiles_professional them
                  WHERE them.user_id = p_professional
                    AND them.company_name IS NOT NULL
                    AND btrim(them.company_name) <> ''
                    AND lower(btrim(them.company_name)) = lower(btrim(me.company_name)))
  ) THEN
    RETURN true;
  END IF;
  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_referral_proven(p_referral uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_caller UUID := auth.uid();
  v_ref    RECORD;
BEGIN
  IF v_caller IS NULL OR p_referral IS NULL THEN RETURN false; END IF;

  SELECT id, requester_id, professional_id, status INTO v_ref
  FROM referrals WHERE id = p_referral;

  IF NOT FOUND THEN RETURN false; END IF;
  IF v_caller <> v_ref.requester_id AND v_caller <> v_ref.professional_id THEN
    RAISE EXCEPTION 'caller is not a party to this referral'
      USING ERRCODE = '42501';
  END IF;
  IF v_ref.status::text NOT IN ('application_submitted', 'closed') THEN
    RETURN false;
  END IF;

  INSERT INTO proven_referrals (referral_id, professional_id, confirmed_by)
  VALUES (v_ref.id, v_ref.professional_id, v_caller)
  ON CONFLICT (referral_id) DO NOTHING;

  PERFORM app_recalc_trust(v_ref.professional_id);
  RETURN true;
END;
$function$;

NOTIFY pgrst, 'reload schema';
