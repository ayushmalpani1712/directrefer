-- Migration 98: three small Phase 2 pieces. APPLIED to production 2026-12-18.
-- 1. saved_candidates: a recruiter's "Save candidate" choices are stored, so they survive a reload.
--    A user reads, adds and removes only their own rows.
-- 2. Signup records acceptance: when the signup form sends terms_accepted (the box
--    "I am 18 or older and I agree to the Terms and Privacy Policy" was ticked), the new
--    account gets terms_accepted_at and privacy_accepted_at set to the signup time.
--    Accounts created through Google or LinkedIn do not pass that box, so they are left empty.
-- 3. An admin account's professional profile can never be shown in search.
-- Rollback: database/98-saved-candidates-consent-admin-listing-rollback.sql

BEGIN;

CREATE TABLE IF NOT EXISTS public.saved_candidates (
  recruiter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (recruiter_id, candidate_id)
);

ALTER TABLE public.saved_candidates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.saved_candidates FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_candidates TO authenticated;
GRANT ALL ON public.saved_candidates TO service_role;

CREATE POLICY saved_candidates_select_own ON public.saved_candidates
  FOR SELECT TO authenticated USING (recruiter_id = (SELECT auth.uid()));
CREATE POLICY saved_candidates_insert_own ON public.saved_candidates
  FOR INSERT TO authenticated WITH CHECK (recruiter_id = (SELECT auth.uid()) AND candidate_id <> (SELECT auth.uid()));
CREATE POLICY saved_candidates_delete_own ON public.saved_candidates
  FOR DELETE TO authenticated USING (recruiter_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text := new.raw_user_meta_data ->> 'role';
  v_accepted timestamptz := CASE WHEN (new.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN now() ELSE NULL END;
BEGIN
  INSERT INTO public.users (id, full_name, email, role, avatar_url, terms_accepted_at, privacy_accepted_at)
  VALUES (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.email,
    CASE WHEN v_role IN ('job_seeker', 'professional', 'recruiter')
         THEN v_role::user_role ELSE 'job_seeker'::user_role END,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', null),
    v_accepted,
    v_accepted
  );
  return new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.keep_admin_profile_hidden()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.show_on_find IS DISTINCT FROM false
     AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.user_id AND u.role = 'admin') THEN
    NEW.show_on_find := false;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.keep_admin_profile_hidden() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_0_pro_admin_hidden ON public.profiles_professional;
CREATE TRIGGER trg_0_pro_admin_hidden BEFORE INSERT OR UPDATE ON public.profiles_professional
  FOR EACH ROW EXECUTE FUNCTION public.keep_admin_profile_hidden();

COMMIT;
