BEGIN;

CREATE OR REPLACE FUNCTION public.app_is_privileged()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN true;
  END IF;
  IF current_user = 'anon' THEN
    RETURN false;
  END IF;
  RETURN coalesce(public.is_admin(), false);
END;
$$;
REVOKE ALL ON FUNCTION public.app_is_privileged() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_is_privileged() TO authenticated, anon;

CREATE OR REPLACE FUNCTION public.app_my_email_confirmed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL);
$$;
REVOKE ALL ON FUNCTION public.app_my_email_confirmed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_my_email_confirmed() TO authenticated;

CREATE OR REPLACE FUNCTION public.referral_slots_used(p_professional uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT count(*)::integer
    FROM public.referrals
   WHERE professional_id = p_professional
     AND status IN ('accepted', 'referral_submitted', 'application_submitted')
     AND created_at >= date_trunc('month', now());
$$;
REVOKE ALL ON FUNCTION public.referral_slots_used(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.referral_slots_used(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.app_referral_target_check(p_professional uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_open boolean;
  v_capacity integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_professional AND role = 'professional' AND deleted_at IS NULL) THEN
    RETURN 'not_professional';
  END IF;
  SELECT open_for_referrals, referral_capacity INTO v_open, v_capacity
    FROM public.profiles_professional WHERE user_id = p_professional;
  IF NOT FOUND OR v_open IS NOT TRUE THEN
    RETURN 'closed';
  END IF;
  IF public.referral_slots_used(p_professional) >= coalesce(v_capacity, 5) THEN
    RETURN 'full';
  END IF;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.app_referral_target_check(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_referral_target_check(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_users_protected()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false;
    NEW.professional_verified := false;
    NEW.recruiter_verified := false;
    NEW.work_email_verified := false;
    NEW.work_verification_method := NULL;
    NEW.referral_priority := false;
    NEW.successful_invites := 0;
    NEW.status := 'active';
    NEW.is_demo := false;
    NEW.referred_by := NULL;
    NEW.invite_code_used := NULL;
    NEW.email_verified := public.app_my_email_confirmed();
    RETURN NEW;
  END IF;
  IF NEW.email_verified IS DISTINCT FROM OLD.email_verified
     AND NOT (NEW.email_verified IS TRUE AND public.app_my_email_confirmed()) THEN
    RAISE EXCEPTION 'Email verification is set by sign-in, not by the profile' USING ERRCODE = '42501';
  END IF;
  IF (NEW.verified, NEW.professional_verified, NEW.recruiter_verified, NEW.work_email_verified,
      NEW.work_verification_method, NEW.referral_priority, NEW.successful_invites, NEW.is_demo,
      NEW.referred_by, NEW.invite_code_used)
     IS DISTINCT FROM
     (OLD.verified, OLD.professional_verified, OLD.recruiter_verified, OLD.work_email_verified,
      OLD.work_verification_method, OLD.referral_priority, OLD.successful_invites, OLD.is_demo,
      OLD.referred_by, OLD.invite_code_used) THEN
    RAISE EXCEPTION 'Verification and trust fields can only be changed by DirectRefer' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND (OLD.status = 'suspended' OR NEW.status = 'suspended') THEN
    RAISE EXCEPTION 'Account suspension can only be changed by an admin' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_users_protected ON public.users;
CREATE TRIGGER trg_0_users_protected
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_users_protected();

CREATE OR REPLACE FUNCTION public.guard_professional_stats()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF NEW.referral_capacity IS NOT NULL AND (NEW.referral_capacity < 1 OR NEW.referral_capacity > 20) THEN
    RAISE EXCEPTION 'Referrals per month must be between 1 and 20' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.rating := 0;
    NEW.review_count := 0;
    NEW.success_rate := 0;
    NEW.response_rate := 0;
    NEW.avg_reply_hours := 24;
    NEW.referrals_used := 0;
    NEW.capacity_reset_at := now();
    RETURN NEW;
  END IF;
  IF (NEW.rating, NEW.review_count, NEW.success_rate, NEW.response_rate, NEW.avg_reply_hours,
      NEW.referrals_used, NEW.capacity_reset_at)
     IS DISTINCT FROM
     (OLD.rating, OLD.review_count, OLD.success_rate, OLD.response_rate, OLD.avg_reply_hours,
      OLD.referrals_used, OLD.capacity_reset_at) THEN
    RAISE EXCEPTION 'Ratings and referral stats are calculated by DirectRefer' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_professional_stats ON public.profiles_professional;
CREATE TRIGGER trg_0_professional_stats
  BEFORE INSERT OR UPDATE ON public.profiles_professional
  FOR EACH ROW EXECUTE FUNCTION public.guard_professional_stats();

CREATE OR REPLACE FUNCTION public.guard_seeker_screening()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.screening_score := 0;
    NEW.quality_tier := NULL;
    NEW.screening_status := 'not_started';
    RETURN NEW;
  END IF;
  IF (NEW.screening_score, NEW.quality_tier, NEW.screening_status)
     IS DISTINCT FROM (OLD.screening_score, OLD.quality_tier, OLD.screening_status) THEN
    RAISE EXCEPTION 'Screening results are set by reviewers' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_seeker_screening ON public.profiles_job_seeker;
CREATE TRIGGER trg_0_seeker_screening
  BEFORE INSERT OR UPDATE ON public.profiles_job_seeker
  FOR EACH ROW EXECUTE FUNCTION public.guard_seeker_screening();

CREATE OR REPLACE FUNCTION public.guard_trust_scores()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.score := 0;
    NEW.tier := 'unverified';
    NEW.badge := 'self-declared';
    NEW.acceptance_rate := 0;
    NEW.profile_quality := 0;
    NEW.referral_quality := 0;
    NEW.response_reliability := 0;
    RETURN NEW;
  END IF;
  NEW.score := OLD.score;
  NEW.tier := OLD.tier;
  NEW.badge := OLD.badge;
  NEW.acceptance_rate := OLD.acceptance_rate;
  NEW.profile_quality := OLD.profile_quality;
  NEW.referral_quality := OLD.referral_quality;
  NEW.response_reliability := OLD.response_reliability;
  NEW.calculated_at := OLD.calculated_at;
  NEW.version := OLD.version;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_trust_scores ON public.trust_scores;
CREATE TRIGGER trg_0_trust_scores
  BEFORE INSERT OR UPDATE ON public.trust_scores
  FOR EACH ROW EXECUTE FUNCTION public.guard_trust_scores();

CREATE OR REPLACE FUNCTION public.guard_screening_attempts()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.id, NEW.candidate_id, NEW.job_id, NEW.criteria_id) IS DISTINCT FROM (OLD.id, OLD.candidate_id, OLD.job_id, OLD.criteria_id) THEN
      RAISE EXCEPTION 'A screening attempt cannot be moved to another candidate or job' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = OLD.job_id AND j.recruiter_id = v_uid) THEN
      RETURN NEW;
    END IF;
    IF OLD.candidate_id = v_uid
       AND (to_jsonb(NEW) - ARRAY['evidence', 'updated_at']) = (to_jsonb(OLD) - ARRAY['evidence', 'updated_at']) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Screening attempts are reviewed by the recruiter or DirectRefer' USING ERRCODE = '42501';
  END IF;
  IF NEW.candidate_id = v_uid THEN
    IF NEW.score IS NOT NULL OR NEW.passed IS TRUE THEN
      NEW.evidence := coalesce(NEW.evidence, '{}'::jsonb)
        || jsonb_build_object('self_reported_score', NEW.score, 'self_reported_passed', NEW.passed);
    END IF;
    NEW.score := NULL;
    NEW.passed := false;
    NEW.quality_tier := NULL;
    NEW.status := 'pending_review';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.evaluated_at := NULL;
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.referrals r WHERE r.professional_id = v_uid AND r.requester_id = NEW.candidate_id)
     OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = NEW.job_id AND j.recruiter_id = v_uid) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'You can only screen candidates who asked you for a referral or applied to your job' USING ERRCODE = '42501';
END;
$$;
DROP TRIGGER IF EXISTS trg_0_screening_attempts ON public.screening_attempts;
CREATE TRIGGER trg_0_screening_attempts
  BEFORE INSERT OR UPDATE ON public.screening_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_screening_attempts();

CREATE OR REPLACE FUNCTION public.guard_referrals()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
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
$$;
DROP TRIGGER IF EXISTS trg_0_referrals_guard ON public.referrals;
CREATE TRIGGER trg_0_referrals_guard
  BEFORE INSERT OR UPDATE ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.guard_referrals();

DROP POLICY IF EXISTS referrals_update_requester ON public.referrals;
CREATE POLICY referrals_update_requester ON public.referrals
  FOR UPDATE TO authenticated
  USING (requester_id = (SELECT auth.uid()))
  WITH CHECK (requester_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can create reviews" ON public.reviews;
CREATE POLICY "Users can create reviews" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.referrals
       WHERE referrals.requester_id = (SELECT auth.uid())
         AND referrals.professional_id = reviews.professional_id
         AND referrals.status IN ('accepted', 'referral_submitted', 'application_submitted')
    )
  );

CREATE OR REPLACE FUNCTION public.can_vouch(p_professional uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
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
  IF EXISTS (SELECT 1 FROM referrals
              WHERE professional_id = p_professional
                AND requester_id = v_caller
                AND status::text IN ('accepted', 'referral_submitted', 'application_submitted')) THEN
    RETURN true;
  END IF;
  IF EXISTS (
    SELECT 1 FROM conversations c
     WHERE ((c.user_a_id = v_caller AND c.user_b_id = p_professional)
         OR (c.user_b_id = v_caller AND c.user_a_id = p_professional))
       AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = v_caller)
       AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = p_professional)
  ) THEN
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
$$;

DROP POLICY IF EXISTS vouches_insert_own ON public.vouches;
CREATE POLICY vouches_insert_own ON public.vouches
  FOR INSERT
  WITH CHECK (auth.uid() = vouched_by AND public.can_vouch(professional_id));

CREATE OR REPLACE FUNCTION public.guard_vouches()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.vouched_by = NEW.professional_id THEN
      RAISE EXCEPTION 'You cannot vouch for yourself' USING ERRCODE = '42501';
    END IF;
    NEW.status := 'active';
    NEW.created_at := now();
    RETURN NEW;
  END IF;
  IF (NEW.professional_id, NEW.vouched_by, NEW.created_at) IS DISTINCT FROM (OLD.professional_id, OLD.vouched_by, OLD.created_at)
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'removed') THEN
    RAISE EXCEPTION 'A vouch can only be withdrawn' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_vouches_guard ON public.vouches;
CREATE TRIGGER trg_0_vouches_guard
  BEFORE INSERT OR UPDATE ON public.vouches
  FOR EACH ROW EXECUTE FUNCTION public.guard_vouches();

CREATE OR REPLACE FUNCTION public.guard_referral_incentives()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Incentives are approved by an admin' USING ERRCODE = '42501';
  END IF;
  IF NEW.amount < 0 THEN
    RAISE EXCEPTION 'Incentive amount cannot be negative' USING ERRCODE = '22023';
  END IF;
  NEW.status := 'pending';
  NEW.approved_by := NULL;
  NEW.approved_at := NULL;
  NEW.paid_at := NULL;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_incentives_guard ON public.referral_incentives;
CREATE TRIGGER trg_0_incentives_guard
  BEFORE INSERT OR UPDATE ON public.referral_incentives
  FOR EACH ROW EXECUTE FUNCTION public.guard_referral_incentives();

CREATE OR REPLACE FUNCTION public.guard_invites()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.uses := 0;
    RETURN NEW;
  END IF;
  IF (NEW.uses, NEW.inviter_id, NEW.code) IS DISTINCT FROM (OLD.uses, OLD.inviter_id, OLD.code) THEN
    RAISE EXCEPTION 'Invite usage is counted by DirectRefer' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_invites_guard ON public.invites;
CREATE TRIGGER trg_0_invites_guard
  BEFORE INSERT OR UPDATE ON public.invites
  FOR EACH ROW EXECUTE FUNCTION public.guard_invites();

CREATE OR REPLACE FUNCTION public.guard_applications()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'submitted';
    RETURN NEW;
  END IF;
  IF (NEW.candidate_id, NEW.job_id) IS DISTINCT FROM (OLD.candidate_id, OLD.job_id) THEN
    RAISE EXCEPTION 'An application cannot be moved to another job or person' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = OLD.job_id AND j.recruiter_id = v_uid)
     AND NEW.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Only the recruiter can move an application forward' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_applications_guard ON public.applications;
CREATE TRIGGER trg_0_applications_guard
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_applications();

CREATE OR REPLACE FUNCTION public.guard_professional_capacities()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.used := 0;
    NEW.referrals_used := 0;
    RETURN NEW;
  END IF;
  NEW.used := OLD.used;
  NEW.referrals_used := OLD.referrals_used;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_0_capacities_guard ON public.professional_capacities;
CREATE TRIGGER trg_0_capacities_guard
  BEFORE INSERT OR UPDATE ON public.professional_capacities
  FOR EACH ROW EXECUTE FUNCTION public.guard_professional_capacities();

REVOKE ALL ON FUNCTION
  public.guard_users_protected(), public.guard_professional_stats(), public.guard_seeker_screening(),
  public.guard_trust_scores(), public.guard_screening_attempts(), public.guard_referrals(),
  public.guard_vouches(), public.guard_referral_incentives(), public.guard_invites(),
  public.guard_applications(), public.guard_professional_capacities()
FROM PUBLIC, anon, authenticated;

COMMIT;
