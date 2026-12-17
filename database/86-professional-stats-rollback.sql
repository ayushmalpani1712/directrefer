BEGIN;

DROP TRIGGER IF EXISTS trg_stats_referrals ON public.referrals;
DROP TRIGGER IF EXISTS trg_stats_reviews ON public.reviews;
DROP TRIGGER IF EXISTS trg_2_referral_responded ON public.referrals;
DROP FUNCTION IF EXISTS public.trg_refresh_stats_from_referrals();
DROP FUNCTION IF EXISTS public.trg_refresh_stats_from_reviews();
DROP FUNCTION IF EXISTS public.mark_referral_responded();
DROP FUNCTION IF EXISTS public.refresh_professional_stats(uuid);

UPDATE public.profiles_professional SET
  response_rate = coalesce(response_rate, 0),
  avg_reply_hours = coalesce(avg_reply_hours, 24),
  success_rate = coalesce(success_rate, 0),
  rating = coalesce(rating, 0);

ALTER TABLE public.profiles_professional
  ALTER COLUMN response_rate SET DEFAULT 0, ALTER COLUMN response_rate SET NOT NULL,
  ALTER COLUMN avg_reply_hours SET DEFAULT 24, ALTER COLUMN avg_reply_hours SET NOT NULL,
  ALTER COLUMN success_rate SET DEFAULT 0, ALTER COLUMN success_rate SET NOT NULL,
  ALTER COLUMN rating SET DEFAULT 0, ALTER COLUMN rating SET NOT NULL;

ALTER TABLE public.referrals DROP COLUMN IF EXISTS responded_at;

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

  -- Component 1: response reliability (0-25)
  v_avg_hours := COALESCE(v_avg_hours, 48);
  IF v_avg_hours <= 2 THEN v_response := 25;
  ELSIF v_avg_hours <= 12 THEN v_response := 20;
  ELSIF v_avg_hours <= 24 THEN v_response := 15;
  ELSIF v_avg_hours <= 48 THEN v_response := 10;
  ELSE v_response := 5; END IF;

  -- Component 2: acceptance rate (0-25), neutral 13 with no history
  IF v_total > 0 THEN
    v_acceptance := round((v_accepted::NUMERIC / v_total) * 25);
  END IF;

  -- Component 3: referral quality (0-25), neutral 13 with no history
  IF v_total > 0 THEN
    v_success_rate := COALESCE(v_success_rate, 0);
    IF v_success_rate >= 80 THEN v_quality := 25;
    ELSIF v_success_rate >= 60 THEN v_quality := 20;
    ELSIF v_success_rate >= 40 THEN v_quality := 15;
    ELSIF v_success_rate >= 20 THEN v_quality := 10;
    ELSE v_quality := 5; END IF;
  END IF;

  -- Component 4: profile quality (0-25), neutral 13 below half-complete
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

  -- Badge levels (server-computed from real data, never client input):
  -- verified-employer > proven > endorsed > linked > self-declared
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

SELECT public.app_recalc_trust(user_id) FROM public.profiles_professional;

COMMIT;
