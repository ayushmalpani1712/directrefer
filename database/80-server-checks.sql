-- ============================================================================
-- 80. Server-side checks for invites, screening rules, trust points, job board
-- ============================================================================
-- Additive only. 81 removes the direct table access these replace.
--
--   check_invite_code(code)   valid + target role for ONE code, callable
--                             signed out (login page ?invite= links). Nobody
--                             can list codes any more once 81 runs.
--   redeem_invite(code)       counts an invite once per new account (account
--                             under 7 days old, not the inviter, under
--                             max_uses), recorded in invite_redemptions.
--   screening_rules()         full active screening rules incl. scoring rules,
--                             for professionals, recruiters and admins only.
--                             Candidates see questions, not how they're scored.
--   record_trust_event(kind, ref)   trust points with fixed amounts, only for
--                             a real event the caller is part of, once each:
--                               referral_accepted  +2  professional on that referral
--                               referral_rejected  -1  professional on that referral
--                               screening_passed   +5  admin / reviewer / job's recruiter
--   public_jobs               active, live jobs for the signed-out job board
--
-- Rollback: 80-server-checks-rollback.sql
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.invite_redemptions (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  code text NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invite_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invite_redemptions FROM PUBLIC, anon, authenticated;

ALTER TABLE public.trust_score_adjustments ADD COLUMN IF NOT EXISTS ref_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS trust_score_adjustments_once_per_event
  ON public.trust_score_adjustments (user_id, reason, ref_id) WHERE ref_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.check_invite_code(p_code text)
RETURNS TABLE (valid boolean, target_role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (i.max_uses IS NULL OR i.uses < i.max_uses), i.target_role
  FROM public.invites i
  WHERE i.code = btrim(p_code)
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.redeem_invite(p_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_inv public.invites%ROWTYPE;
  v_new int;
BEGIN
  IF v_uid IS NULL THEN RETURN false; END IF;
  SELECT * INTO v_inv FROM public.invites WHERE code = btrim(p_code) FOR UPDATE;
  IF NOT FOUND OR v_inv.inviter_id = v_uid THEN RETURN false; END IF;
  IF v_inv.max_uses IS NOT NULL AND v_inv.uses >= v_inv.max_uses THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.created_at > now() - interval '7 days') THEN
    RETURN false;
  END IF;
  INSERT INTO public.invite_redemptions (user_id, code) VALUES (v_uid, v_inv.code) ON CONFLICT (user_id) DO NOTHING;
  GET DIAGNOSTICS v_new = ROW_COUNT;
  IF v_new = 0 THEN RETURN false; END IF;
  UPDATE public.invites SET uses = uses + 1 WHERE id = v_inv.id;
  UPDATE public.users SET invite_code_used = v_inv.code WHERE id = v_uid AND invite_code_used IS NULL;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.screening_rules()
RETURNS SETOF public.screening_criteria
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.* FROM public.screening_criteria c
  WHERE c.is_active
    AND (public.is_admin() OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.deleted_at IS NULL AND u.role::text IN ('professional', 'recruiter', 'admin')))
  ORDER BY c.created_at;
$$;

CREATE OR REPLACE FUNCTION public.record_trust_event(p_kind text, p_ref uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_target uuid;
  v_amount numeric;
  v_reason text;
  v_category text;
  v_new int;
BEGIN
  IF v_uid IS NULL OR p_ref IS NULL THEN RETURN false; END IF;

  IF p_kind IN ('referral_accepted', 'referral_rejected') THEN
    SELECT r.professional_id INTO v_target
    FROM public.referrals r
    WHERE r.id = p_ref AND r.deleted_at IS NULL AND r.professional_id = v_uid
      AND CASE WHEN p_kind = 'referral_accepted'
               THEN r.status::text NOT IN ('pending', 'rejected', 'expired')
               ELSE r.status::text = 'rejected' END;
    v_category := 'referral_response';
    IF p_kind = 'referral_accepted' THEN v_amount := 2; v_reason := 'Referral accepted';
    ELSE v_amount := -1; v_reason := 'Referral rejected'; END IF;
  ELSIF p_kind = 'screening_passed' THEN
    SELECT a.candidate_id INTO v_target
    FROM public.screening_attempts a
    WHERE a.id = p_ref AND a.passed IS TRUE
      AND (public.is_admin() OR a.reviewed_by = v_uid
           OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = a.job_id AND j.recruiter_id = v_uid));
    v_amount := 5; v_reason := 'Passed screening'; v_category := 'screening';
  ELSE
    RETURN false;
  END IF;

  IF v_target IS NULL THEN RETURN false; END IF;
  INSERT INTO public.trust_score_adjustments (user_id, adjustment, reason, category, ref_id)
  VALUES (v_target, v_amount, v_reason, v_category, p_ref)
  ON CONFLICT (user_id, reason, ref_id) WHERE ref_id IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS v_new = ROW_COUNT;
  RETURN v_new > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_invite_code(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.redeem_invite(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.screening_rules() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_trust_event(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_invite_code(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_invite(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.screening_rules() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_trust_event(text, uuid) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.public_jobs WITH (security_invoker = false) AS
  SELECT id, title, department, location, type, salary_range, description, posted_at,
         status, recruiter_id, application_url, experience_level, company_id
  FROM public.jobs
  WHERE status::text = 'active' AND stage::text = 'active' AND deleted_at IS NULL
    AND (expires_at IS NULL OR expires_at > now());

REVOKE ALL ON public.public_jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_jobs TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT p.proname, has_function_privilege('anon', p.oid, 'execute') AS anon_can_run
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('check_invite_code', 'redeem_invite', 'screening_rules', 'record_trust_event');
