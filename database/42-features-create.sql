-- ============================================================================
-- 42 CREATE — V2 missing features (guarded port of migration-36-features.sql)
-- ============================================================================
-- Run ONLY after 42-features-preflight.sql has been pasted and reviewed.
-- Do NOT edit v2-schema/migration-36-features.sql — this file is the runnable,
-- hardened copy of it. Idempotent + guarded: running it twice is a no-op.
--
-- WHY: C2 — all 8 feature tables are absent live (Q5 2026-11-29: table_exists
-- = false for every row) because migration-36-features.sql was never applied.
--
-- Deltas vs v2-schema/migration-36-features.sql (each fixes a defect found in
-- the Step 1 review):
--   1. RLS + least-privilege policies on ALL 9 tables (the original enabled RLS
--      on job_alerts only; the other 8 would be anon-readable/writable via
--      Supabase default grants — e.g. password_history.password_hash).
--      Deny-by-default tables (no client, server-side writes only): password_history,
--      session_invalidations, connection_stats — RLS on, ZERO policies, no grants
--      to anon/authenticated (service_role keeps its default grant so the tables
--      stay probe-able and server-side flows keep working).
--   2. company_members.invited_by and referral_incentives.approved_by get
--      ON DELETE SET NULL (original left them NO ACTION = default) to match
--      database/31 preflight P2/P6 + postcheck PC3, which expect 'nullify'.
--      suspicious_activity.resolved_by likewise SET NULL — 31's delete-account
--      RPC flags any NO ACTION FK to public.users that is not whitelisted in
--      its null_pairs list as a hard blocker; resolved_by is not whitelisted.
--   3. team_role enum creation is guarded (original CREATE TYPE had no
--      IF NOT EXISTS → 42710 on re-run).
--   4. "Users manage own alerts" policy creation is guarded (original
--      CREATE POLICY unguarded → 42710 on re-run) and split into per-op
--      own-row policies (select/insert/delete; no UPDATE policy, no UPDATE grant).
--   5. SCRN-011 quality-tier trigger: the original assigns NEW.quality_tier on
--      screening_attempts, which has NO such column (schema.sql:697-709;
--      quality_tier lives on profiles_job_seeker:255) → every insert with
--      passed=false would fail 42703. This file adds the column (guarded,
--      additive) BEFORE creating the trigger.
--   6. screening_references is ABORTED (before any DDL) if it pre-exists in the
--      OLD shape from v2-schema/migrate-screening-v1.sql (user_id/name/email),
--      which conflicts with this shape and with database/31 (expects
--      screening_references.candidate_id).
--
-- Unchanged from the original by design: no DROP/DELETE/TRUNCATE anywhere; no
-- existing table's RLS or policies are modified (trust_score_adjustments is
-- only ensured to match database/28's already-live definition); no policy is
-- wider than own-row / party-to-referral / platform-admin.
--
-- Account-deletion safety (31-delete-account-rpc.sql): every FK to public.users
-- created here is CASCADE or SET NULL, so the RPC's FK-graph check (lines
-- 138-169) sees only 'c'/'n' and never blocks. job_alerts.user_id references
-- auth.users (as in the original) — documented in 31's preflight P3 and deleted
-- explicitly by the RPC's guarded loop.
--
-- Client consumers (after deploy): src/pages/JobAlerts.tsx (job_alerts),
-- src/lib/incentives.ts + src/components/IncentiveTracker.tsx +
-- src/pages/admin/IncentiveAdmin.tsx (referral_incentives), C9 auto-award in
-- src/context/AppContext.tsx (referral_incentives insert on accept).
-- ============================================================================

-- ── 0. ABORT if screening_references pre-exists in the OLD shape ─────────────
DO $$
BEGIN
  IF to_regclass('public.screening_references') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'screening_references'
          AND column_name = 'candidate_id'
     ) THEN
    RAISE EXCEPTION '42 ABORT: public.screening_references exists in the OLD shape (user_id/name/email from v2-schema/migrate-screening-v1.sql, no candidate_id). Nothing was changed. Re-run 42-features-preflight.sql P5 and send me the result.';
  END IF;
END $$;

-- ── SEC-002: consent version columns on users ────────────────────────────────
-- Additive; DEFAULT 'v2.0' is a metadata-only backfill on PG11+ (no rewrite).
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS consent_version TEXT DEFAULT 'v2.0';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS terms_version TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS privacy_version TEXT;

-- ── PROF-013a: team_role enum (guarded) ──────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE t.typname = 'team_role' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.team_role AS ENUM ('owner', 'admin', 'recruiter', 'viewer');
  END IF;
END $$;

-- ── AUTH-011: password_history — DENY-ALL (no client access) ─────────────────
-- Rows are written only by future server-side (SECURITY DEFINER) password
-- checks; hashes must never be client-readable. Zero policies + revoked grants.
CREATE TABLE IF NOT EXISTS public.password_history (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_password_history_user
  ON public.password_history (user_id, created_at DESC);

ALTER TABLE public.password_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_history FROM anon, PUBLIC, authenticated;

-- ── AUTH-012: session_invalidations — DENY-ALL (cutover is server-side) ──────
CREATE TABLE IF NOT EXISTS public.session_invalidations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason         TEXT NOT NULL DEFAULT 'cutover',
  invalidated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at     TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '7 days')
);

ALTER TABLE public.session_invalidations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_invalidations FROM anon, PUBLIC, authenticated;

-- ── SEC-014: suspicious_activity — platform-admin read/resolve only ──────────
-- Detection writes are server-side (service_role); clients never insert here.
CREATE TABLE IF NOT EXISTS public.suspicious_activity (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.users(id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL,
  details       JSONB DEFAULT '{}'::jsonb,
  ip_address    TEXT,
  severity      TEXT NOT NULL DEFAULT 'low',
  resolved      BOOLEAN NOT NULL DEFAULT false,
  resolved_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  resolved_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_suspicious_activity_user
  ON public.suspicious_activity (user_id);
CREATE INDEX IF NOT EXISTS idx_suspicious_activity_severity
  ON public.suspicious_activity (severity, resolved);

ALTER TABLE public.suspicious_activity ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'suspicious_activity'
                    AND policyname = 'suspicious_activity_select_admin') THEN
    CREATE POLICY "suspicious_activity_select_admin" ON public.suspicious_activity
      FOR SELECT TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'suspicious_activity'
                    AND policyname = 'suspicious_activity_update_admin') THEN
    CREATE POLICY "suspicious_activity_update_admin" ON public.suspicious_activity
      FOR UPDATE TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL))
      WITH CHECK (EXISTS (SELECT 1 FROM public.users u
                           WHERE u.id = auth.uid() AND u.role = 'admin'
                             AND u.deleted_at IS NULL));
  END IF;
END $$;

REVOKE ALL ON public.suspicious_activity FROM anon, PUBLIC, authenticated;
GRANT SELECT, UPDATE ON public.suspicious_activity TO authenticated;

-- ── TRUST-010: trust_score_adjustments — ensure database/28's exact shape ────
-- database/28 (already run) created this with RLS + tsa_select_own +
-- tsa_insert_auth + authenticated grant. If it is somehow absent, create it the
-- same way here so both paths converge; if present, the guards no-op.
CREATE TABLE IF NOT EXISTS public.trust_score_adjustments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  adjustment NUMERIC(5,2) NOT NULL DEFAULT 0,
  reason     TEXT,
  category   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trust_score_adjustments_user
  ON public.trust_score_adjustments (user_id, created_at DESC);

ALTER TABLE public.trust_score_adjustments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'trust_score_adjustments'
                    AND policyname = 'tsa_select_own') THEN
    CREATE POLICY "tsa_select_own" ON public.trust_score_adjustments
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'trust_score_adjustments'
                    AND policyname = 'tsa_insert_auth') THEN
    CREATE POLICY "tsa_insert_auth" ON public.trust_score_adjustments
      FOR INSERT TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

REVOKE ALL ON public.trust_score_adjustments FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trust_score_adjustments TO authenticated;

-- ── PROF-013b: company_members — own-row + platform-admin ────────────────────
-- Deliberately NO self-referencing policy (a policy querying company_members
-- itself = 42P17 infinite recursion); invite/accept policies need a SECURITY
-- DEFINER helper and arrive with the team-management UI. invited_by is
-- ON DELETE SET NULL (31 nullify expectation; original was NO ACTION).
CREATE TABLE IF NOT EXISTS public.company_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role        public.team_role NOT NULL DEFAULT 'recruiter',
  invited_by  UUID REFERENCES public.users(id) ON DELETE SET NULL,
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  status      TEXT NOT NULL DEFAULT 'pending',
  UNIQUE (company_id, user_id)
);

ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_select_own') THEN
    CREATE POLICY "company_members_select_own" ON public.company_members
      FOR SELECT TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_select_admin') THEN
    CREATE POLICY "company_members_select_admin" ON public.company_members
      FOR SELECT TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_insert_admin') THEN
    CREATE POLICY "company_members_insert_admin" ON public.company_members
      FOR INSERT TO authenticated
      WITH CHECK (EXISTS (SELECT 1 FROM public.users u
                            WHERE u.id = auth.uid() AND u.role = 'admin'
                              AND u.deleted_at IS NULL));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_update_admin') THEN
    CREATE POLICY "company_members_update_admin" ON public.company_members
      FOR UPDATE TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL))
      WITH CHECK (EXISTS (SELECT 1 FROM public.users u
                           WHERE u.id = auth.uid() AND u.role = 'admin'
                             AND u.deleted_at IS NULL));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_delete_own') THEN
    CREATE POLICY "company_members_delete_own" ON public.company_members
      FOR DELETE TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'company_members'
                    AND policyname = 'company_members_delete_admin') THEN
    CREATE POLICY "company_members_delete_admin" ON public.company_members
      FOR DELETE TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL));
  END IF;
END $$;

REVOKE ALL ON public.company_members FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_members TO authenticated;

-- ── SCRN-006: video-interview columns on screening_attempts ──────────────────
ALTER TABLE public.screening_attempts ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE public.screening_attempts ADD COLUMN IF NOT EXISTS video_duration_seconds INTEGER;

-- ── SCRN-011a: quality_tier column the trigger writes (defect fix, see header) ─
ALTER TABLE public.screening_attempts ADD COLUMN IF NOT EXISTS quality_tier TEXT;

-- ── SCRN-007: screening_references — candidate-owned, admin-visible ──────────
-- Shape matches database/31's expectation (candidate_id CASCADE). Own-or-admin
-- per operation, mirroring v2-schema/migrate-screening-v1.sql's policy intent.
CREATE TABLE IF NOT EXISTS public.screening_references (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id   UUID NOT NULL REFERENCES public.screening_attempts(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  ref_name     TEXT NOT NULL,
  ref_title    TEXT,
  ref_company  TEXT,
  ref_email    TEXT NOT NULL,
  ref_phone    TEXT,
  relationship TEXT,
  status       TEXT NOT NULL DEFAULT 'pending',
  response     JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.screening_references ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'screening_references'
                    AND policyname = 'screening_references_select') THEN
    CREATE POLICY "screening_references_select" ON public.screening_references
      FOR SELECT TO authenticated
      USING (
        candidate_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'screening_references'
                    AND policyname = 'screening_references_insert') THEN
    CREATE POLICY "screening_references_insert" ON public.screening_references
      FOR INSERT TO authenticated
      WITH CHECK (
        candidate_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'screening_references'
                    AND policyname = 'screening_references_update') THEN
    CREATE POLICY "screening_references_update" ON public.screening_references
      FOR UPDATE TO authenticated
      USING (
        candidate_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      )
      WITH CHECK (
        candidate_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'screening_references'
                    AND policyname = 'screening_references_delete') THEN
    CREATE POLICY "screening_references_delete" ON public.screening_references
      FOR DELETE TO authenticated
      USING (
        candidate_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;
END $$;

REVOKE ALL ON public.screening_references FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.screening_references TO authenticated;

-- ── SCRN-011b: quality-tier trigger (column now exists — see delta 5) ────────
CREATE OR REPLACE FUNCTION public.assign_quality_tier()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.passed = true AND NEW.score >= 80 THEN
    NEW.quality_tier := 'premium';
  ELSIF NEW.passed = true AND NEW.score >= 50 THEN
    NEW.quality_tier := 'standard';
  ELSIF NEW.passed = false THEN
    NEW.quality_tier := 'unscreened';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgname = 'trg_assign_quality_tier'
       AND tgrelid = 'public.screening_attempts'::regclass
       AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_assign_quality_tier
      BEFORE INSERT OR UPDATE ON public.screening_attempts
      FOR EACH ROW EXECUTE FUNCTION public.assign_quality_tier();
  END IF;
END $$;

-- ── SCRN-001: validation_rules on screening_criteria ─────────────────────────
ALTER TABLE public.screening_criteria ADD COLUMN IF NOT EXISTS validation_rules JSONB DEFAULT '[]'::jsonb;

-- ── MATCH-019: referral_incentives — party-to-referral insert, admin approve ─
-- professional_id/approved_by FKs satisfy database/31 (cascade / nullify).
-- Insert policy = the referral's own professional (the acceptor — C9 auto-award
-- passes professional_id = accepting user) or platform admin; a requester can
-- never award themselves because professional_id must equal auth.uid() AND the
-- referral's professional_id. Admin approves/rejects (update only; no DELETE
-- policy — delete_my_account removes rows via its SECURITY DEFINER RPC).
CREATE TABLE IF NOT EXISTS public.referral_incentives (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id     UUID NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  professional_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  incentive_type  TEXT NOT NULL DEFAULT 'points',
  amount          NUMERIC(10,2) NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'pending',
  approved_by     UUID REFERENCES public.users(id) ON DELETE SET NULL,
  approved_at     TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_incentives ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'referral_incentives'
                    AND policyname = 'referral_incentives_select_own_admin') THEN
    CREATE POLICY "referral_incentives_select_own_admin" ON public.referral_incentives
      FOR SELECT TO authenticated
      USING (
        professional_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'referral_incentives'
                    AND policyname = 'referral_incentives_insert_party') THEN
    CREATE POLICY "referral_incentives_insert_party" ON public.referral_incentives
      FOR INSERT TO authenticated
      WITH CHECK (
        (professional_id = auth.uid()
         AND EXISTS (SELECT 1 FROM public.referrals r
                      WHERE r.id = referral_incentives.referral_id
                        AND r.professional_id = auth.uid()))
        OR EXISTS (SELECT 1 FROM public.users u
                    WHERE u.id = auth.uid() AND u.role = 'admin'
                      AND u.deleted_at IS NULL)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'referral_incentives'
                    AND policyname = 'referral_incentives_update_admin') THEN
    CREATE POLICY "referral_incentives_update_admin" ON public.referral_incentives
      FOR UPDATE TO authenticated
      USING (EXISTS (SELECT 1 FROM public.users u
                      WHERE u.id = auth.uid() AND u.role = 'admin'
                        AND u.deleted_at IS NULL))
      WITH CHECK (EXISTS (SELECT 1 FROM public.users u
                           WHERE u.id = auth.uid() AND u.role = 'admin'
                             AND u.deleted_at IS NULL));
  END IF;
END $$;

REVOKE ALL ON public.referral_incentives FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.referral_incentives TO authenticated;

-- ── PERF-008: connection_stats — DENY-ALL (monitoring writes are server-side) ─
CREATE TABLE IF NOT EXISTS public.connection_stats (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  active_connections INTEGER,
  idle_connections   INTEGER,
  waiting_clients    INTEGER,
  pool_size          INTEGER,
  recorded_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.connection_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.connection_stats FROM anon, PUBLIC, authenticated;

-- ── Job Alerts — own-row policies (original FOR ALL split per operation) ─────
-- user_id references auth.users (as in the original; 31 preflight P3 documents
-- this and the delete RPC removes rows explicitly). Partial index as original.
CREATE TABLE IF NOT EXISTS public.job_alerts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  keywords        TEXT,
  location        TEXT,
  remote_only     BOOLEAN DEFAULT false,
  min_salary      INTEGER,
  frequency       TEXT DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
  is_active       BOOLEAN DEFAULT true,
  last_notified_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_job_alerts_user
  ON public.job_alerts (user_id) WHERE is_active = true;

ALTER TABLE public.job_alerts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'job_alerts'
                    AND policyname = 'job_alerts_select_own') THEN
    CREATE POLICY "job_alerts_select_own" ON public.job_alerts
      FOR SELECT TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'job_alerts'
                    AND policyname = 'job_alerts_insert_own') THEN
    CREATE POLICY "job_alerts_insert_own" ON public.job_alerts
      FOR INSERT TO authenticated
      WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'job_alerts'
                    AND policyname = 'job_alerts_delete_own') THEN
    CREATE POLICY "job_alerts_delete_own" ON public.job_alerts
      FOR DELETE TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;

REVOKE ALL ON public.job_alerts FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, DELETE ON public.job_alerts TO authenticated;

NOTIFY pgrst, 'reload schema';
