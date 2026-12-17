BEGIN;

CREATE INDEX IF NOT EXISTS idx_referrals_requester_created ON public.referrals (requester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_created ON public.messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_created ON public.reports (reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_pending_created ON public.referrals (created_at) WHERE status = 'pending';

CREATE OR REPLACE FUNCTION public.app_too_often(p_count bigint, p_max integer, p_wait text)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_count >= p_max THEN
    RAISE EXCEPTION 'You are doing that too often. Please try again in %.', p_wait
      USING ERRCODE = 'P0001', HINT = 'rate_limited';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_referrals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM referrals WHERE requester_id = NEW.requester_id AND created_at > now() - interval '1 hour'), 10, 'an hour');
  PERFORM public.app_too_often((SELECT count(*) FROM referrals WHERE requester_id = NEW.requester_id AND created_at > now() - interval '1 day'), 30, 'a day');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM messages WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 minute'), 30, 'a minute');
  PERFORM public.app_too_often((SELECT count(*) FROM messages WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 hour'), 300, 'an hour');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_conversations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF public.app_is_privileged_caller() OR v_uid IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM conversations WHERE (user_a_id = v_uid OR user_b_id = v_uid) AND created_at > now() - interval '1 hour'), 20, 'an hour');
  PERFORM public.app_too_often((SELECT count(*) FROM conversations WHERE (user_a_id = v_uid OR user_b_id = v_uid) AND created_at > now() - interval '1 day'), 60, 'a day');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_reports()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM reports WHERE reporter_id = NEW.reporter_id AND created_at > now() - interval '1 day'), 10, 'a day');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_reviews()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM reviews WHERE reviewer_id = NEW.reviewer_id AND created_at > now() - interval '1 day'), 10, 'a day');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rate_limit_vouches()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  PERFORM public.app_too_often((SELECT count(*) FROM vouches WHERE vouched_by = NEW.vouched_by AND created_at > now() - interval '1 day'), 10, 'a day');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_is_privileged_caller()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '');
BEGIN
  IF v_role NOT IN ('authenticated', 'anon') THEN
    RETURN true;
  END IF;
  RETURN coalesce(public.is_admin(), false);
END;
$$;

DROP TRIGGER IF EXISTS trg_1_rate_referrals ON public.referrals;
CREATE TRIGGER trg_1_rate_referrals BEFORE INSERT ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_referrals();
DROP TRIGGER IF EXISTS trg_1_rate_messages ON public.messages;
CREATE TRIGGER trg_1_rate_messages BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_messages();
DROP TRIGGER IF EXISTS trg_1_rate_conversations ON public.conversations;
CREATE TRIGGER trg_1_rate_conversations BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_conversations();
DROP TRIGGER IF EXISTS trg_1_rate_reports ON public.reports;
CREATE TRIGGER trg_1_rate_reports BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_reports();
DROP TRIGGER IF EXISTS trg_1_rate_reviews ON public.reviews;
CREATE TRIGGER trg_1_rate_reviews BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_reviews();
DROP TRIGGER IF EXISTS trg_1_rate_vouches ON public.vouches;
CREATE TRIGGER trg_1_rate_vouches BEFORE INSERT ON public.vouches
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_vouches();

CREATE OR REPLACE FUNCTION public.run_daily_referral_maintenance()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reminded integer;
  v_expired integer;
  v_synced integer;
BEGIN
  WITH due AS (
    SELECT r.id, r.professional_id, r.job_title
      FROM referrals r
     WHERE r.status = 'pending'
       AND r.created_at < now() - interval '11 days'
       AND r.created_at >= now() - interval '14 days'
       AND NOT EXISTS (SELECT 1 FROM notifications n
                        WHERE n.entity_id = r.id AND n.type = 'referral_expiring' AND n.user_id = r.professional_id)
  ), ins AS (
    INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
    SELECT professional_id, 'referral_expiring', 'Referral request expires soon',
           'A request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' expires in 3 days unless you reply.',
           'referral', id
      FROM due
    RETURNING 1
  )
  SELECT count(*) INTO v_reminded FROM ins;

  WITH gone AS (
    UPDATE referrals
       SET status = 'expired', pipeline_stage = 'expired', progress = 0
     WHERE status = 'pending' AND created_at < now() - interval '14 days'
    RETURNING id, requester_id, professional_id, job_title
  ), ins AS (
    INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
    SELECT requester_id, 'referral_expired', 'Referral request expired',
           'Your request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' got no reply in 14 days. You can ask someone else.',
           'referral', id
      FROM gone
    UNION ALL
    SELECT professional_id, 'referral_expired', 'Referral request expired',
           'A request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' expired after 14 days without a reply.',
           'referral', id
      FROM gone
    RETURNING 1
  )
  SELECT count(*) / 2 INTO v_expired FROM ins;

  WITH fix AS (
    UPDATE profiles_professional pp
       SET referrals_used = public.referral_slots_used(pp.user_id),
           capacity_reset_at = date_trunc('month', now())
     WHERE pp.referrals_used IS DISTINCT FROM public.referral_slots_used(pp.user_id)
        OR pp.capacity_reset_at IS DISTINCT FROM date_trunc('month', now())
    RETURNING 1
  )
  SELECT count(*) INTO v_synced FROM fix;

  RETURN jsonb_build_object('reminded', v_reminded, 'expired', v_expired, 'slots_synced', v_synced);
END;
$$;
REVOKE ALL ON FUNCTION public.run_daily_referral_maintenance() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'directrefer-daily-referrals';
SELECT cron.schedule('directrefer-daily-referrals', '30 3 * * *', 'SELECT public.run_daily_referral_maintenance()');

CREATE TABLE IF NOT EXISTS public.blocked_email_domains (
  domain text PRIMARY KEY CHECK (domain = lower(btrim(domain))),
  source text NOT NULL DEFAULT 'disposable-email-domains',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_email_domains ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.blocked_email_domains FROM anon, authenticated;
DROP POLICY IF EXISTS blocked_email_domains_admin ON public.blocked_email_domains;
CREATE POLICY blocked_email_domains_admin ON public.blocked_email_domains
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT, INSERT, DELETE ON public.blocked_email_domains TO authenticated;

CREATE OR REPLACE FUNCTION public.normalize_email(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN split_part(e, '@', 2) IN ('gmail.com', 'googlemail.com')
      THEN replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
    ELSE split_part(split_part(e, '@', 1), '+', 1) || '@' || split_part(e, '@', 2)
  END
  FROM (SELECT lower(btrim(coalesce(p_email, ''))) AS e) x;
$$;

CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_email text := lower(btrim(coalesce(event -> 'user' ->> 'email', '')));
  v_domain text;
  v_norm text;
BEGIN
  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RETURN '{}'::jsonb;
  END IF;
  v_domain := split_part(v_email, '@', 2);
  IF EXISTS (SELECT 1 FROM public.blocked_email_domains b
              WHERE b.domain = v_domain OR v_domain LIKE '%.' || b.domain) THEN
    RETURN jsonb_build_object('error', jsonb_build_object(
      'http_code', 400,
      'message', 'Please sign up with a permanent email address. Temporary inboxes are not accepted.'));
  END IF;
  v_norm := public.normalize_email(v_email);
  IF EXISTS (SELECT 1 FROM auth.users u
              WHERE u.email IS NOT NULL
                AND lower(u.email) <> v_email
                AND public.normalize_email(u.email) = v_norm) THEN
    RETURN jsonb_build_object('error', jsonb_build_object(
      'http_code', 400,
      'message', 'An account with this email already exists. Please sign in.'));
  END IF;
  RETURN '{}'::jsonb;
END;
$$;
REVOKE ALL ON FUNCTION public.hook_before_user_created(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;

REVOKE ALL ON FUNCTION
  public.rate_limit_referrals(), public.rate_limit_messages(), public.rate_limit_conversations(),
  public.rate_limit_reports(), public.rate_limit_reviews(), public.rate_limit_vouches()
FROM PUBLIC, anon, authenticated;

COMMIT;
