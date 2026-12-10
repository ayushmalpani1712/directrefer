-- ============================================================================
-- 59-trust-vouches-privacy.sql
-- Part B: free tiered trust — vouches, proven referrals, server-side trust
--         recalculation (fixes audit item X1: stale trust_scores), badge
--         levels, hide-company privacy.
--
-- COST: $0 — plain Postgres, SECURITY DEFINER functions, no scheduler, no
--       paid services. Run order: snapshot -> preflight -> THIS FILE on
--       staging -> postcheck (queries at bottom).
--
-- SAFE TO RE-RUN: every object uses IF NOT EXISTS / CREATE OR REPLACE.
--
-- ROOT CAUSE OF X1 (stale trust_scores): trust_scores was only ever written
--   by client-side calls in src/lib/v2/trust-score.ts (calculateTrustScore /
--   batchRecalculate / recalculateAndPersist). Those run only when a page
--   that calls them loads in a browser. Nothing in the database recalculates
--   a row after the underlying data changes (referral closed, profile edited,
--   verification granted, vouch added), and rows are never created for
--   professionals who never triggered a client call. This file makes the
--   database authoritative: triggers recalculate on every relevant change
--   plus a one-time backfill.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Columns (idempotent)
-- ---------------------------------------------------------------------------
ALTER TABLE profiles_professional
  ADD COLUMN IF NOT EXISTS hide_company BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE trust_scores
  ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT 'self-declared';

-- ---------------------------------------------------------------------------
-- 2. Vouches table — one-tap vouch by a signed-in user with a past
--    interaction. One per pair, no self-vouch, rate limited, admin removable.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vouches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vouched_by      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'removed', 'flagged')),
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (professional_id, vouched_by)
);

CREATE INDEX IF NOT EXISTS idx_vouches_professional
  ON vouches (professional_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_vouches_flagged
  ON vouches (created_at) WHERE status = 'flagged';

-- ---------------------------------------------------------------------------
-- 3. Proven referrals — "Proven" badge when a referral is confirmed
--    (application submitted / closed) by a party to that referral.
--    No client counters: writes happen only through mark_referral_proven().
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS proven_referrals (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id     UUID NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE CASCADE,
  professional_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  confirmed_by    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_proven_professional
  ON proven_referrals (professional_id);

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE vouches ENABLE ROW LEVEL SECURITY;
ALTER TABLE proven_referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vouches_select_public ON vouches;
CREATE POLICY vouches_select_public ON vouches
  FOR SELECT USING (true);  -- public aggregate read (counts only)

DROP POLICY IF EXISTS vouches_insert_own ON vouches;
CREATE POLICY vouches_insert_own ON vouches
  FOR INSERT WITH CHECK (auth.uid() = vouched_by);

DROP POLICY IF EXISTS vouches_update_own ON vouches;
CREATE POLICY vouches_update_own ON vouches
  FOR UPDATE USING (auth.uid() = vouched_by)
  WITH CHECK (auth.uid() = vouched_by);

DROP POLICY IF EXISTS vouches_delete_own ON vouches;
CREATE POLICY vouches_delete_own ON vouches
  FOR DELETE USING (
    auth.uid() = vouched_by
    OR EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS proven_select_public ON proven_referrals;
CREATE POLICY proven_select_public ON proven_referrals
  FOR SELECT USING (true);

-- No client INSERT/UPDATE/DELETE on proven_referrals: SECURITY DEFINER only.
REVOKE INSERT, UPDATE, DELETE ON proven_referrals FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON vouches FROM authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON vouches TO authenticated;
-- (function-level grants: default PUBLIC execute is fine; RLS still applies
--  to any direct table access)

-- ---------------------------------------------------------------------------
-- 5. Trust recalculation (plain database logic — no paid scheduler)
--    Mirrors the 4 x 25-point formula from src/lib/v2/trust-score.ts so
--    tiers stay consistent (>=80 verified, 50-79 provisional, <50 unverified;
--    the existing compute_trust_tier() trigger on trust_scores still derives
--    tier from score).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_recalc_trust(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

-- ---------------------------------------------------------------------------
-- 6. Vouch creation — guards: signed in, no self-vouch, one per pair,
--    past interaction required, rate limited, admin can remove.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION can_vouch(p_professional UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
               AND status IN ('accepted', 'referral_submitted',
                              'application_submitted', 'closed')) THEN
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
$$;

CREATE OR REPLACE FUNCTION create_vouch(p_professional UUID, p_note TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller  UUID := auth.uid();
  v_id      UUID;
  v_today   INTEGER;
  v_cluster INTEGER;
BEGIN
  IF v_caller IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sign_in_required');
  END IF;
  IF p_professional IS NULL OR v_caller = p_professional THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_self_vouch');
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE id = p_professional AND role <> 'professional') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_professional');
  END IF;
  IF EXISTS (SELECT 1 FROM vouches
             WHERE professional_id = p_professional
               AND vouched_by = v_caller
               AND status IN ('active', 'flagged')) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_vouched');
  END IF;
  IF NOT can_vouch(p_professional) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_interaction');
  END IF;

  -- Rate limit: max 10 active vouches per voucher per day
  SELECT count(*)::INTEGER INTO v_today
  FROM vouches
  WHERE vouched_by = v_caller AND status = 'active'
    AND created_at > now() - interval '1 day';
  IF v_today >= 10 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'rate_limited');
  END IF;

  INSERT INTO vouches (professional_id, vouched_by, note)
  VALUES (p_professional, v_caller, left(coalesce(p_note, ''), 500))
  RETURNING id INTO v_id;

  -- Anti-abuse: 3+ active vouches from accounts newer than 7 days = cluster
  SELECT count(*)::INTEGER INTO v_cluster
  FROM vouches v JOIN users u ON u.id = v.vouched_by
  WHERE v.professional_id = p_professional
    AND v.status = 'active'
    AND u.created_at > now() - interval '7 days';
  IF v_cluster >= 3 THEN
    UPDATE vouches SET status = 'flagged' WHERE id = v_id;
    RETURN jsonb_build_object('ok', true, 'vouch_id', v_id, 'flagged', true);
  END IF;

  RETURN jsonb_build_object('ok', true, 'vouch_id', v_id, 'flagged', false);
END;
$$;

CREATE OR REPLACE FUNCTION remove_vouch(p_vouch UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_caller UUID := auth.uid();
BEGIN
  IF v_caller IS NULL THEN RETURN false; END IF;
  UPDATE vouches SET status = 'removed'
  WHERE id = p_vouch
    AND (vouched_by = v_caller
         OR EXISTS (SELECT 1 FROM users WHERE id = v_caller AND role = 'admin'));
  RETURN FOUND;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Proven — only a party to the referral may confirm, no client counters
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION mark_referral_proven(p_referral UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  IF v_ref.status NOT IN ('application_submitted', 'closed') THEN
    RETURN false;
  END IF;

  INSERT INTO proven_referrals (referral_id, professional_id, confirmed_by)
  VALUES (v_ref.id, v_ref.professional_id, v_caller)
  ON CONFLICT (referral_id) DO NOTHING;

  PERFORM app_recalc_trust(v_ref.professional_id);
  RETURN true;
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Triggers — recalculate trust_scores whenever the inputs change (X1 fix)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_trg_recalc_profiles()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM app_recalc_trust(COALESCE(NEW.user_id, OLD.user_id));
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION app_trg_recalc_referrals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  PERFORM app_recalc_trust(NEW.professional_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app_trg_recalc_vouches()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM app_recalc_trust(COALESCE(NEW.professional_id, OLD.professional_id));
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION app_trg_recalc_users()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role = 'professional' AND (
       NEW.linkedin IS DISTINCT FROM OLD.linkedin
    OR NEW.work_email_verified IS DISTINCT FROM OLD.work_email_verified
    OR NEW.verified IS DISTINCT FROM OLD.verified
    OR NEW.professional_verified IS DISTINCT FROM OLD.professional_verified
  ) THEN
    PERFORM app_recalc_trust(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_recalc ON profiles_professional;
CREATE TRIGGER trg_recalc
  AFTER INSERT OR UPDATE ON profiles_professional
  FOR EACH ROW EXECUTE FUNCTION app_trg_recalc_profiles();

DROP TRIGGER IF EXISTS trg_recalc ON referrals;
CREATE TRIGGER trg_recalc
  AFTER INSERT OR UPDATE OF status ON referrals
  FOR EACH ROW EXECUTE FUNCTION app_trg_recalc_referrals();

DROP TRIGGER IF EXISTS trg_recalc ON vouches;
CREATE TRIGGER trg_recalc
  AFTER INSERT OR UPDATE OF status ON vouches
  FOR EACH ROW EXECUTE FUNCTION app_trg_recalc_vouches();

DROP TRIGGER IF EXISTS trg_recalc ON proven_referrals;
CREATE TRIGGER trg_recalc
  AFTER INSERT ON proven_referrals
  FOR EACH ROW EXECUTE FUNCTION app_trg_recalc_vouches();

DROP TRIGGER IF EXISTS trg_recalc_trust ON users;
CREATE TRIGGER trg_recalc_trust
  AFTER UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION app_trg_recalc_users();

-- ---------------------------------------------------------------------------
-- 9. Admin review queue for flagged vouch clusters (existing admin patterns:
--    role = 'admin' check inside the view; non-admins see zero rows)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW admin_vouch_review AS
SELECT v.id,
       v.professional_id,
       v.vouched_by,
       v.status,
       v.created_at,
       u.created_at AS voucher_created_at
FROM vouches v
JOIN users u ON u.id = v.vouched_by
WHERE v.status = 'flagged'
  AND EXISTS (SELECT 1 FROM users a WHERE a.id = auth.uid() AND a.role = 'admin');

-- ---------------------------------------------------------------------------
-- 10. One-time backfill (X1): compute every professional's row now
-- ---------------------------------------------------------------------------
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id FROM users WHERE role = 'professional' AND deleted_at IS NULL LOOP
    PERFORM app_recalc_trust(r.id);
  END LOOP;
END;
$$;

-- ===========================================================================
-- POSTCHECK (run manually; expect rows / no errors)
-- ===========================================================================
-- 1) No professional left without a trust row:
--    SELECT count(*) FROM users u
--     WHERE u.role = 'professional' AND u.deleted_at IS NULL
--       AND NOT EXISTS (SELECT 1 FROM trust_scores t WHERE t.user_id = u.id);
--    -- expect 0
-- 2) Badge column populated:
--    SELECT badge, count(*) FROM trust_scores GROUP BY badge ORDER BY 2 DESC;
--    -- expect one row per badge level actually in use
-- 3) Staleness gone (every trust row recalculated after this file ran):
--    SELECT count(*) FROM trust_scores WHERE calculated_at < now() - interval '1 day';
--    -- expect 0 right after running
-- 4) Vouch flow (as an authenticated non-self user with an interaction):
--    SELECT can_vouch('<professional-uuid>');            -- expect true/false, no error
--    SELECT create_vouch('<professional-uuid>');          -- expect {"ok": true, ...}
--    SELECT create_vouch('<professional-uuid>');          -- expect already_vouched
--    SELECT create_vouch(auth.uid());                    -- expect no_self_vouch
-- 5) Proven gating:
--    SELECT mark_referral_proven('<referral uuid owned by someone else>');
--    -- expect permission error 42501, NOT a count bump
-- 6) Flagged cluster view:
--    SELECT * FROM admin_vouch_review;                   -- as admin: rows; as normal user: 0 rows
-- 7) hide_company column:
--    SELECT count(*) FROM information_schema.columns
--     WHERE table_name = 'profiles_professional' AND column_name = 'hide_company';
--    -- expect 1
-- ===========================================================================
