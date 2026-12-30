BEGIN;

CREATE OR REPLACE VIEW public.professional_directory
WITH (security_invoker = false, security_barrier = true) AS
SELECT
  p.user_id,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::text ELSE p.company_name END AS company_name,
  p.job_title,
  p.department,
  p.years_experience,
  p.open_for_referrals,
  p.referral_capacity,
  p.referrals_used,
  p.referral_policy,
  p.bio,
  p.skills,
  p.response_rate,
  p.avg_reply_hours,
  p.success_rate,
  p.rating,
  p.review_count,
  p.github_url,
  p.open_positions,
  p.is_open_to_work,
  p.college,
  p.banner_style,
  p.show_on_find,
  p.avatar_color,
  p.capacity_reset_at,
  p.profile_completeness,
  p.deleted_at,
  p.updated_at,
  p.hide_company,
  p.languages,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::jsonb ELSE p.experience END AS experience,
  btrim(COALESCE(p.company_name, ''::text)) <> ''::text AND btrim(COALESCE(p.job_title, ''::text)) <> ''::text AS listed,
  p.referral_needs,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::text ELSE p.company_domain END AS company_domain,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::text ELSE p.company_logo_url END AS company_logo_url,
  (SELECT count(*) FROM public.referrals r
    WHERE r.professional_id = p.user_id AND r.deleted_at IS NULL
      AND ((r.status = 'pending' AND r.created_at < now() - interval '7 days')
        OR (r.status = 'expired' AND r.pipeline_stage = 'expired' AND r.updated_at > now() - interval '30 days'))) >= 2 AS not_answering
FROM public.profiles_professional p
WHERE p.user_id IS NOT NULL
  AND auth.uid() IS NOT NULL
  AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));

CREATE OR REPLACE FUNCTION public.run_daily_referral_maintenance()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_reminded integer;
  v_expired integer;
  v_synced integer;
  v_nudged integer;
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

  WITH due AS (
    SELECT r.id, r.requester_id, r.job_title
      FROM referrals r
     WHERE r.status = 'pending' AND r.deleted_at IS NULL
       AND r.created_at < now() - interval '5 days'
       AND r.created_at >= now() - interval '14 days'
       AND NOT EXISTS (SELECT 1 FROM notifications n
                        WHERE n.entity_id = r.id AND n.type = 'referral_waiting' AND n.user_id = r.requester_id)
  ), ins AS (
    INSERT INTO notifications (user_id, type, title, description, entity_type, entity_id)
    SELECT requester_id, 'referral_waiting', 'No reply yet',
           'Your request for ' || coalesce(nullif(btrim(job_title), ''), 'a role') || ' has had no reply in 5 days. You can move it to someone who is active.',
           'referral', id
      FROM due
    RETURNING 1
  )
  SELECT count(*) INTO v_nudged FROM ins;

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

  RETURN jsonb_build_object('reminded', v_reminded, 'expired', v_expired, 'slots_synced', v_synced, 'nudged', v_nudged);
END;
$function$;

ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
  CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message', 'request_waiting'));

COMMIT;
