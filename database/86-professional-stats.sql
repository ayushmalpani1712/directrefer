BEGIN;

ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS responded_at timestamptz;

UPDATE public.referrals r
   SET responded_at = coalesce(
         (SELECT min(h.created_at) FROM public.state_history h
           WHERE h.entity_type = 'referral' AND h.entity_id = r.id
             AND h.new_value IN ('accepted', 'declined', 'rejected', 'referral_submitted')),
         CASE WHEN r.status IN ('accepted', 'rejected') AND r.updated_at > r.created_at THEN r.updated_at END)
 WHERE r.responded_at IS NULL
   AND r.status IN ('accepted', 'rejected', 'referral_submitted', 'application_submitted');

ALTER TABLE public.profiles_professional
  ALTER COLUMN response_rate DROP NOT NULL, ALTER COLUMN response_rate DROP DEFAULT,
  ALTER COLUMN avg_reply_hours DROP NOT NULL, ALTER COLUMN avg_reply_hours DROP DEFAULT,
  ALTER COLUMN success_rate DROP NOT NULL, ALTER COLUMN success_rate DROP DEFAULT,
  ALTER COLUMN rating DROP NOT NULL, ALTER COLUMN rating DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.mark_referral_responded()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.responded_at := NULL;
    RETURN NEW;
  END IF;
  IF NOT public.app_is_privileged() THEN
    NEW.responded_at := OLD.responded_at;
  END IF;
  IF OLD.responded_at IS NULL AND OLD.status = 'pending'
     AND NEW.status IN ('accepted', 'rejected') THEN
    NEW.responded_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_2_referral_responded ON public.referrals;
CREATE TRIGGER trg_2_referral_responded
  BEFORE INSERT OR UPDATE ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.mark_referral_responded();

CREATE OR REPLACE FUNCTION public.refresh_professional_stats(p_professional uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_answered integer;
  v_missed integer;
  v_avg_hours numeric;
  v_accepted integer;
  v_submitted integer;
  v_reviews integer;
  v_rating numeric;
BEGIN
  IF p_professional IS NULL THEN
    RETURN;
  END IF;
  SELECT count(*) FILTER (WHERE responded_at IS NOT NULL),
         count(*) FILTER (WHERE status = 'expired' AND pipeline_stage = 'expired'),
         avg(extract(epoch FROM (responded_at - created_at)) / 3600.0) FILTER (WHERE responded_at IS NOT NULL),
         count(*) FILTER (WHERE status IN ('accepted', 'referral_submitted', 'application_submitted')),
         count(*) FILTER (WHERE status IN ('referral_submitted', 'application_submitted'))
    INTO v_answered, v_missed, v_avg_hours, v_accepted, v_submitted
    FROM referrals
   WHERE professional_id = p_professional AND deleted_at IS NULL;

  SELECT count(*), avg(rating) INTO v_reviews, v_rating
    FROM reviews WHERE professional_id = p_professional;

  UPDATE profiles_professional SET
    response_rate = CASE WHEN v_answered + v_missed >= 3 THEN round(100.0 * v_answered / (v_answered + v_missed)) END,
    avg_reply_hours = CASE WHEN v_answered >= 3 THEN round(greatest(v_avg_hours, 0), 1) END,
    success_rate = CASE WHEN v_accepted >= 3 THEN round(100.0 * v_submitted / v_accepted) END,
    review_count = v_reviews,
    rating = CASE WHEN v_reviews > 0 THEN round(v_rating, 1) END
  WHERE user_id = p_professional
    AND (response_rate, avg_reply_hours, success_rate, review_count, rating) IS DISTINCT FROM
        (CASE WHEN v_answered + v_missed >= 3 THEN round(100.0 * v_answered / (v_answered + v_missed)) END,
         CASE WHEN v_answered >= 3 THEN round(greatest(v_avg_hours, 0), 1) END,
         CASE WHEN v_accepted >= 3 THEN round(100.0 * v_submitted / v_accepted) END,
         v_reviews,
         CASE WHEN v_reviews > 0 THEN round(v_rating, 1) END);
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_professional_stats(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_refresh_stats_from_referrals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_professional_stats(OLD.professional_id);
    RETURN OLD;
  END IF;
  PERFORM public.refresh_professional_stats(NEW.professional_id);
  IF TG_OP = 'UPDATE' AND OLD.professional_id IS DISTINCT FROM NEW.professional_id THEN
    PERFORM public.refresh_professional_stats(OLD.professional_id);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_stats_referrals ON public.referrals;
CREATE TRIGGER trg_stats_referrals
  AFTER INSERT OR DELETE OR UPDATE OF status, pipeline_stage, responded_at, deleted_at, professional_id ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.trg_refresh_stats_from_referrals();

CREATE OR REPLACE FUNCTION public.trg_refresh_stats_from_reviews()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_professional_stats(OLD.professional_id);
    RETURN OLD;
  END IF;
  PERFORM public.refresh_professional_stats(NEW.professional_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_stats_reviews ON public.reviews;
CREATE TRIGGER trg_stats_reviews
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.trg_refresh_stats_from_reviews();

REVOKE ALL ON FUNCTION public.mark_referral_responded(), public.trg_refresh_stats_from_referrals(), public.trg_refresh_stats_from_reviews()
FROM PUBLIC, anon, authenticated;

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
    NEW.rating := NULL;
    NEW.review_count := 0;
    NEW.success_rate := NULL;
    NEW.response_rate := NULL;
    NEW.avg_reply_hours := NULL;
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

CREATE OR REPLACE FUNCTION public.app_recalc_trust(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_avg_hours      NUMERIC;
  v_total          INTEGER;
  v_accepted       INTEGER;
  v_response       NUMERIC := 10;
  v_acceptance     NUMERIC := 13;
  v_quality        NUMERIC := 13;
  v_profile        NUMERIC := 13;
  v_points         INTEGER := 0;
  v_success_rate   NUMERIC := 0;
  v_score          NUMERIC;
  v_badge          TEXT := 'self-declared';
  v_linkedin       TEXT;
  v_work_verified  BOOLEAN := false;
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;

  SELECT avg_reply_hours, success_rate
    INTO v_avg_hours, v_success_rate
    FROM profiles_professional WHERE user_id = p_user_id;

  SELECT linkedin, work_email_verified
    INTO v_linkedin, v_work_verified
    FROM users WHERE id = p_user_id;

  SELECT count(*)::INTEGER,
         count(*) FILTER (WHERE status = 'accepted')::INTEGER
    INTO v_total, v_accepted
    FROM referrals WHERE professional_id = p_user_id;
  IF v_avg_hours IS NULL THEN v_response := 13;
  ELSIF v_avg_hours <= 2 THEN v_response := 25;
  ELSIF v_avg_hours <= 12 THEN v_response := 20;
  ELSIF v_avg_hours <= 24 THEN v_response := 15;
  ELSIF v_avg_hours <= 48 THEN v_response := 10;
  ELSE v_response := 5; END IF;
  IF v_total > 0 THEN
    v_acceptance := round((v_accepted::NUMERIC / v_total) * 25);
  END IF;
  IF v_total > 0 AND v_success_rate IS NOT NULL THEN
    IF v_success_rate >= 80 THEN v_quality := 25;
    ELSIF v_success_rate >= 60 THEN v_quality := 20;
    ELSIF v_success_rate >= 40 THEN v_quality := 15;
    ELSIF v_success_rate >= 20 THEN v_quality := 10;
    ELSE v_quality := 5; END IF;
  END IF;
  SELECT
    (CASE WHEN job_title IS NOT NULL AND btrim(job_title) <> '' THEN 15 ELSE 0 END) +
    (CASE WHEN company_name IS NOT NULL AND btrim(company_name) <> '' THEN 15 ELSE 0 END) +
    (CASE WHEN bio IS NOT NULL AND length(btrim(bio)) > 50 THEN 20 ELSE 0 END) +
    (CASE WHEN skills IS NOT NULL AND array_length(skills, 1) > 0 THEN 15 ELSE 0 END) +
    (CASE WHEN COALESCE(years_experience, 0) > 0 THEN 10 ELSE 0 END) +
    (CASE WHEN referral_policy IS NOT NULL AND btrim(referral_policy) <> '' THEN 10 ELSE 0 END) +
    (CASE WHEN github_url IS NOT NULL AND btrim(github_url) <> '' THEN 5 ELSE 0 END)
    INTO v_points
    FROM profiles_professional WHERE user_id = p_user_id;

  v_points := COALESCE(v_points, 0);
  IF v_points >= 45 THEN
    v_profile := round((v_points::NUMERIC / 90) * 25);
  END IF;

  v_score := v_response + v_acceptance + v_quality + v_profile;
  v_score := GREATEST(0, LEAST(100, v_score));
  IF v_linkedin IS NOT NULL AND btrim(v_linkedin) <> '' THEN
    v_badge := 'linked';
  END IF;
  IF EXISTS (SELECT 1 FROM vouches WHERE professional_id = p_user_id AND status = 'active') THEN
    v_badge := 'endorsed';
  END IF;
  IF EXISTS (SELECT 1 FROM proven_referrals WHERE professional_id = p_user_id) THEN
    v_badge := 'proven';
  END IF;
  IF v_work_verified THEN
    v_badge := 'verified-employer';
  END IF;

  INSERT INTO trust_scores (
    user_id, score, response_reliability, acceptance_rate, referral_quality,
    profile_quality, badge, calculated_at, version, updated_at
  ) VALUES (
    p_user_id, v_score, v_response, v_acceptance, v_quality,
    v_profile, v_badge, now(), 1, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    score                 = EXCLUDED.score,
    response_reliability  = EXCLUDED.response_reliability,
    acceptance_rate       = EXCLUDED.acceptance_rate,
    referral_quality      = EXCLUDED.referral_quality,
    profile_quality       = EXCLUDED.profile_quality,
    badge                 = EXCLUDED.badge,
    calculated_at         = now(),
    version               = trust_scores.version + 1,
    updated_at            = now();
END;
$function$;

SELECT public.refresh_professional_stats(user_id) FROM public.profiles_professional;

SELECT public.app_recalc_trust(user_id) FROM public.profiles_professional;

COMMIT;
