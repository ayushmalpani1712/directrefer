BEGIN;

DROP TRIGGER IF EXISTS trg_0_users_protected ON public.users;
DROP TRIGGER IF EXISTS trg_0_professional_stats ON public.profiles_professional;
DROP TRIGGER IF EXISTS trg_0_seeker_screening ON public.profiles_job_seeker;
DROP TRIGGER IF EXISTS trg_0_trust_scores ON public.trust_scores;
DROP TRIGGER IF EXISTS trg_0_screening_attempts ON public.screening_attempts;
DROP TRIGGER IF EXISTS trg_0_referrals_guard ON public.referrals;
DROP TRIGGER IF EXISTS trg_0_vouches_guard ON public.vouches;
DROP TRIGGER IF EXISTS trg_0_incentives_guard ON public.referral_incentives;
DROP TRIGGER IF EXISTS trg_0_invites_guard ON public.invites;
DROP TRIGGER IF EXISTS trg_0_applications_guard ON public.applications;
DROP TRIGGER IF EXISTS trg_0_capacities_guard ON public.professional_capacities;

DROP FUNCTION IF EXISTS public.guard_users_protected();
DROP FUNCTION IF EXISTS public.guard_professional_stats();
DROP FUNCTION IF EXISTS public.guard_seeker_screening();
DROP FUNCTION IF EXISTS public.guard_trust_scores();
DROP FUNCTION IF EXISTS public.guard_screening_attempts();
DROP FUNCTION IF EXISTS public.guard_referrals();
DROP FUNCTION IF EXISTS public.guard_vouches();
DROP FUNCTION IF EXISTS public.guard_referral_incentives();
DROP FUNCTION IF EXISTS public.guard_invites();
DROP FUNCTION IF EXISTS public.guard_applications();
DROP FUNCTION IF EXISTS public.guard_professional_capacities();

DROP POLICY IF EXISTS referrals_update_requester ON public.referrals;

DROP POLICY IF EXISTS "Users can create reviews" ON public.reviews;
CREATE POLICY "Users can create reviews" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.referrals
       WHERE referrals.requester_id = (SELECT auth.uid())
         AND referrals.professional_id = reviews.professional_id
         AND referrals.status = 'accepted'::referral_status
    )
  );

DROP POLICY IF EXISTS vouches_insert_own ON public.vouches;
CREATE POLICY vouches_insert_own ON public.vouches
  FOR INSERT
  WITH CHECK (auth.uid() = vouched_by);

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
$function$
;

DROP FUNCTION IF EXISTS public.app_referral_target_check(uuid);
DROP FUNCTION IF EXISTS public.referral_slots_used(uuid);
DROP FUNCTION IF EXISTS public.app_my_email_confirmed();
DROP FUNCTION IF EXISTS public.app_is_privileged();

COMMIT;
