BEGIN;

DROP FUNCTION IF EXISTS public.top_referrers(integer);

ALTER TABLE public.profiles_professional DROP COLUMN IF EXISTS show_on_leaderboard;

CREATE OR REPLACE FUNCTION public.guard_referrals()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_check text;
  v_actor text;
  v_move text;
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.requester_id = NEW.professional_id THEN
      RAISE EXCEPTION 'You cannot request a referral from yourself' USING ERRCODE = '42501';
    END IF;
    v_check := public.app_referral_target_check(NEW.professional_id);
    IF v_check = 'not_professional' THEN
      RAISE EXCEPTION 'Referral requests can only go to professionals' USING ERRCODE = '42501';
    ELSIF v_check = 'closed' THEN
      RAISE EXCEPTION 'This professional is not taking referral requests right now' USING ERRCODE = 'P0001';
    ELSIF v_check = 'full' THEN
      RAISE EXCEPTION 'This professional has no referral slots left this month' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.referrals r
       WHERE r.requester_id = NEW.requester_id
         AND r.professional_id = NEW.professional_id
         AND lower(btrim(r.job_title)) = lower(btrim(NEW.job_title))
         AND r.status NOT IN ('rejected', 'expired')
    ) THEN
      RAISE EXCEPTION 'You already have an open request with this professional for this role' USING ERRCODE = '23505';
    END IF;
    NEW.status := 'pending';
    NEW.pipeline_stage := 'requested';
    NEW.progress := 15;
    NEW.pass_reason := NULL;
    NEW.deleted_at := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - ARRAY['status', 'pipeline_stage', 'progress', 'pass_reason', 'updated_at'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['status', 'pipeline_stage', 'progress', 'pass_reason', 'updated_at']) THEN
    RAISE EXCEPTION 'Only the referral status can change after a request is sent' USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.pipeline_stage IS NOT DISTINCT FROM OLD.pipeline_stage
     AND NEW.progress IS NOT DISTINCT FROM OLD.progress
     AND NEW.pass_reason IS NOT DISTINCT FROM OLD.pass_reason THEN
    RETURN NEW;
  END IF;

  IF v_uid = OLD.professional_id THEN
    v_actor := 'professional';
  ELSIF v_uid = OLD.requester_id THEN
    v_actor := 'requester';
  ELSE
    RAISE EXCEPTION 'Not your referral' USING ERRCODE = '42501';
  END IF;

  v_move := CASE
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'pending'
         AND NEW.pipeline_stage = 'under_review' AND coalesce(OLD.pipeline_stage, '') <> 'under_review' THEN 'review'
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN 'accept'
    WHEN v_actor = 'professional' AND OLD.status = 'pending' AND NEW.status = 'rejected' THEN 'decline'
    WHEN v_actor = 'professional' AND OLD.status = 'accepted' AND NEW.status = 'referral_submitted' THEN 'submit'
    WHEN v_actor = 'requester' AND OLD.status = 'pending' AND NEW.status = 'expired' THEN 'cancel'
    WHEN v_actor = 'requester' AND OLD.status = 'referral_submitted' AND NEW.status = 'application_submitted' THEN 'mark_applied'
    WHEN v_actor = 'requester' AND OLD.status = 'application_submitted' AND NEW.status = 'application_submitted'
         AND NEW.pipeline_stage = 'closed' AND coalesce(OLD.pipeline_stage, '') <> 'closed' THEN 'close'
    ELSE NULL
  END;

  IF v_move IS NULL THEN
    RAISE EXCEPTION 'This referral cannot move from % to %', OLD.status, NEW.status USING ERRCODE = '42501';
  END IF;

  IF v_move <> 'decline' THEN
    NEW.pass_reason := OLD.pass_reason;
  END IF;

  NEW.pipeline_stage := CASE v_move
    WHEN 'review' THEN 'under_review'
    WHEN 'accept' THEN 'accepted'
    WHEN 'decline' THEN 'closed'
    WHEN 'submit' THEN 'referral_submitted'
    WHEN 'cancel' THEN 'closed'
    WHEN 'mark_applied' THEN 'application_submitted'
    WHEN 'close' THEN 'closed'
  END;
  NEW.progress := CASE v_move
    WHEN 'review' THEN 35
    WHEN 'accept' THEN 75
    WHEN 'decline' THEN 0
    WHEN 'submit' THEN 85
    WHEN 'cancel' THEN 0
    WHEN 'mark_applied' THEN 95
    WHEN 'close' THEN 100
  END;
  RETURN NEW;
END;
$fn$;

UPDATE public.referrals SET pipeline_stage = 'closed' WHERE pipeline_stage = 'withdrawn';

ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_pipeline_stage_check;

ALTER TABLE public.profiles_recruiter DROP CONSTRAINT IF EXISTS profiles_recruiter_no_work_email;

COMMIT;
