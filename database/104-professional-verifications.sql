-- Migration 104: verification records with levels, expiry, automatic checks,
-- an admin review queue and an audit trail.
--
-- Levels (each named for what was checked):
--   work_email      a code sent to a company-domain address was entered. Active
--                   for 180 days, then it lapses until verified again.
--   profile_review  an admin compared the public LinkedIn profile with the
--                   DirectRefer profile. Does not claim current employment.
--
-- Automatic: a correct code is approved on the spot unless the email domain does
-- not match the company on the profile, or the same address is already verified
-- on another account. Those two cases go to the admin queue.
--
-- Privacy: the work email address is no longer stored. Only its domain and a
-- hash are kept. Existing accounts, flags and referral history are not changed.
BEGIN;

CREATE TABLE public.professional_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  level text NOT NULL CHECK (level IN ('work_email', 'profile_review')),
  status text NOT NULL CHECK (status IN ('active', 'pending_review', 'needs_info', 'rejected', 'expired', 'revoked')),
  company_domain text,
  email_hash text,
  company_name text,
  profile_url text,
  flags text[] NOT NULL DEFAULT '{}',
  user_note text,
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  verified_at timestamptz,
  expires_at timestamptz,
  reminded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX professional_verifications_user_idx ON public.professional_verifications (user_id, created_at DESC);
CREATE UNIQUE INDEX professional_verifications_one_open_idx
  ON public.professional_verifications (user_id, level)
  WHERE status IN ('active', 'pending_review', 'needs_info');
CREATE INDEX professional_verifications_hash_idx
  ON public.professional_verifications (email_hash)
  WHERE status = 'active' AND email_hash IS NOT NULL;
CREATE INDEX professional_verifications_queue_idx
  ON public.professional_verifications (created_at)
  WHERE status IN ('pending_review', 'needs_info');

ALTER TABLE public.professional_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY professional_verifications_select ON public.professional_verifications
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

REVOKE ALL ON public.professional_verifications FROM anon, authenticated;
GRANT SELECT (id, user_id, level, status, company_domain, company_name, profile_url, flags, user_note, admin_note,
              reviewed_by, reviewed_at, verified_at, expires_at, created_at, updated_at)
  ON public.professional_verifications TO authenticated;
GRANT ALL ON public.professional_verifications TO service_role;

ALTER TABLE public.users
  ADD COLUMN work_verified_at timestamptz,
  ADD COLUMN work_verification_expires_at timestamptz,
  ADD COLUMN profile_reviewed_at timestamptz;
GRANT SELECT (work_verified_at, work_verification_expires_at, profile_reviewed_at) ON public.users TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_users_protected()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    NEW.work_verified_at := NULL;
    NEW.work_verification_expires_at := NULL;
    NEW.profile_reviewed_at := NULL;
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
      NEW.referred_by, NEW.invite_code_used, NEW.work_verified_at, NEW.work_verification_expires_at, NEW.profile_reviewed_at)
     IS DISTINCT FROM
     (OLD.verified, OLD.professional_verified, OLD.recruiter_verified, OLD.work_email_verified,
      OLD.work_verification_method, OLD.referral_priority, OLD.successful_invites, OLD.is_demo,
      OLD.referred_by, OLD.invite_code_used, OLD.work_verified_at, OLD.work_verification_expires_at, OLD.profile_reviewed_at) THEN
    RAISE EXCEPTION 'Verification and trust fields can only be changed by DirectRefer' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND (OLD.status = 'suspended' OR NEW.status = 'suspended') THEN
    RAISE EXCEPTION 'Account suspension can only be changed by an admin' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

ALTER TABLE public.verification_requests
  ADD COLUMN email_domain text,
  ADD COLUMN email_hash text;
GRANT SELECT (email_domain) ON public.verification_requests TO authenticated;

CREATE OR REPLACE FUNCTION public.app_company_matches_domain(p_company text, p_domain text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_name text := regexp_replace(lower(coalesce(p_company, '')), '[^a-z0-9]', '', 'g');
  v_initials text := '';
  v_word text;
  v_labels text[] := string_to_array(lower(coalesce(p_domain, '')), '.');
  v_label text;
  v_i int;
BEGIN
  IF length(v_name) < 2 OR coalesce(array_length(v_labels, 1), 0) < 2 THEN
    RETURN false;
  END IF;
  FOREACH v_word IN ARRAY regexp_split_to_array(btrim(lower(p_company)), '[^a-z0-9]+') LOOP
    IF v_word <> '' THEN v_initials := v_initials || left(v_word, 1); END IF;
  END LOOP;
  FOR v_i IN 1 .. array_length(v_labels, 1) - 1 LOOP
    v_label := regexp_replace(v_labels[v_i], '[^a-z0-9]', '', 'g');
    CONTINUE WHEN v_label IN ('www', 'mail', 'email', 'corp', 'co', 'com', 'org', 'net', 'ac', 'edu', 'gov', 'in', 'us', 'uk') OR length(v_label) < 2;
    IF v_label = v_name
       OR (length(v_label) >= 3 AND v_name LIKE v_label || '%')
       OR (length(v_name) >= 3 AND v_label LIKE v_name || '%')
       OR (length(v_initials) >= 2 AND v_label = v_initials) THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.app_log_verification(p_id uuid, p_from text, p_to text, p_reason text, p_meta jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  INSERT INTO public.state_history (entity_type, entity_id, from_state, to_state, triggered_by, changed_by, reason, metadata)
  VALUES ('verification', p_id, p_from, p_to, auth.uid(), auth.uid(), p_reason, coalesce(p_meta, '{}'::jsonb));
$function$;

CREATE OR REPLACE FUNCTION public.app_apply_verification(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v record;
BEGIN
  SELECT * INTO v FROM public.professional_verifications WHERE id = p_id;
  IF v IS NULL THEN RETURN; END IF;
  IF v.level = 'work_email' THEN
    IF v.status = 'active' THEN
      UPDATE public.users
         SET work_email = NULL,
             work_email_verified = true,
             work_verification_method = 'email_otp',
             professional_verified = CASE WHEN role = 'professional' THEN true ELSE professional_verified END,
             recruiter_verified = CASE WHEN role = 'recruiter' THEN true ELSE recruiter_verified END,
             work_verified_at = v.verified_at,
             work_verification_expires_at = v.expires_at
       WHERE id = v.user_id;
    ELSIF v.status IN ('expired', 'revoked') THEN
      UPDATE public.users
         SET work_email_verified = false,
             professional_verified = CASE WHEN role = 'professional' AND work_verification_method = 'email_otp' THEN false ELSE professional_verified END,
             recruiter_verified = CASE WHEN role = 'recruiter' AND work_verification_method = 'email_otp' THEN false ELSE recruiter_verified END,
             work_verification_method = CASE WHEN work_verification_method = 'email_otp' THEN NULL ELSE work_verification_method END,
             work_verification_expires_at = NULL
       WHERE id = v.user_id;
    END IF;
  ELSIF v.level = 'profile_review' THEN
    UPDATE public.users
       SET profile_reviewed_at = CASE WHEN v.status = 'active' THEN v.verified_at
                                      WHEN v.status IN ('expired', 'revoked') THEN NULL
                                      ELSE profile_reviewed_at END
     WHERE id = v.user_id;
  END IF;
  PERFORM public.app_recalc_trust(v.user_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.send_work_email_otp(p_user_id uuid, p_email text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(trim(p_email));
  v_domain text := split_part(lower(trim(p_email)), '@', 2);
  v_code text;
BEGIN
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' THEN
    RETURN json_build_object('success', false, 'message', 'Enter a valid work email.');
  END IF;
  IF v_domain IN ('gmail.com','googlemail.com','yahoo.com','yahoo.co.in','outlook.com','hotmail.com',
                  'live.com','icloud.com','me.com','proton.me','protonmail.com','aol.com','rediffmail.com','zoho.com')
     OR EXISTS (SELECT 1 FROM public.blocked_email_domains b WHERE b.domain = v_domain) THEN
    RETURN json_build_object('success', false, 'message', 'Use your company email, not a personal one.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.professional_verifications
              WHERE user_id = p_user_id AND level = 'work_email' AND status = 'pending_review') THEN
    RETURN json_build_object('success', false, 'message', 'Your work email is already with a reviewer. You will get a notification when it is decided.');
  END IF;
  IF (SELECT count(*) FROM public.verification_requests
      WHERE user_id = p_user_id AND request_type = 'email_otp'
        AND created_at > now() - interval '1 day') >= 5 THEN
    RETURN json_build_object('success', false, 'message', 'Too many codes today. Try again tomorrow.');
  END IF;

  UPDATE public.verification_requests SET status = 'rejected'
  WHERE user_id = p_user_id AND request_type = 'email_otp' AND status = 'pending';

  v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');

  INSERT INTO public.verification_requests (user_id, request_type, work_email, email_domain, email_hash, status, otp_hash, otp_expires_at)
  VALUES (p_user_id, 'email_otp', NULL, v_domain,
          encode(extensions.digest('directrefer-work-email:' || v_email, 'sha256'), 'hex'),
          'pending',
          encode(extensions.digest(p_user_id::text || ':' || v_code, 'sha256'), 'hex'),
          now() + interval '10 minutes');

  RETURN json_build_object('success', true, 'code', v_code, 'email', v_email);
END;
$function$;

CREATE OR REPLACE FUNCTION public.verify_work_email_otp(p_user_id uuid, p_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_request record;
  v_role text;
  v_company text;
  v_domain text;
  v_hash text;
  v_flags text[] := '{}';
  v_id uuid;
  v_old record;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RETURN json_build_object('success', false, 'message', 'You can only verify your own account.');
  END IF;

  SELECT * INTO v_request
  FROM public.verification_requests
  WHERE user_id = p_user_id AND request_type = 'email_otp' AND status = 'pending'
    AND otp_expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_request IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'No active code. Request a new one.');
  END IF;

  IF v_request.otp_hash IS NULL OR v_request.otp_hash <> encode(extensions.digest(p_user_id::text || ':' || trim(coalesce(p_code, '')), 'sha256'), 'hex') THEN
    UPDATE public.verification_requests
    SET otp_attempts = otp_attempts + 1,
        status = CASE WHEN otp_attempts + 1 >= 5 THEN 'rejected' ELSE status END
    WHERE id = v_request.id;
    RETURN json_build_object('success', false, 'message',
      CASE WHEN v_request.otp_attempts + 1 >= 5 THEN 'Too many wrong codes. Request a new one.'
           ELSE 'That code is not right. Try again.' END);
  END IF;

  UPDATE public.verification_requests
  SET status = 'approved', reviewed_at = now(), otp_hash = NULL
  WHERE id = v_request.id;

  v_domain := coalesce(v_request.email_domain, split_part(lower(coalesce(v_request.work_email, '')), '@', 2));
  v_hash := coalesce(v_request.email_hash,
                     encode(extensions.digest('directrefer-work-email:' || lower(coalesce(v_request.work_email, '')), 'sha256'), 'hex'));

  SELECT role::text INTO v_role FROM public.users WHERE id = p_user_id;
  IF v_role = 'recruiter' THEN
    SELECT company_name INTO v_company FROM public.profiles_recruiter WHERE user_id = p_user_id;
  ELSE
    SELECT company_name INTO v_company FROM public.profiles_professional WHERE user_id = p_user_id;
  END IF;
  v_company := nullif(btrim(coalesce(v_company, '')), '');

  IF v_company IS NOT NULL AND NOT public.app_company_matches_domain(v_company, v_domain) THEN
    v_flags := array_append(v_flags, 'company_mismatch');
  END IF;
  IF EXISTS (SELECT 1 FROM public.professional_verifications
              WHERE email_hash = v_hash AND status = 'active' AND user_id <> p_user_id) THEN
    v_flags := array_append(v_flags, 'duplicate_email');
  END IF;

  FOR v_old IN
    SELECT id, status FROM public.professional_verifications
     WHERE user_id = p_user_id AND level = 'work_email' AND status IN ('active', 'pending_review', 'needs_info')
  LOOP
    UPDATE public.professional_verifications
       SET status = 'expired', admin_note = coalesce(admin_note, 'Replaced by a newer verification'), updated_at = now()
     WHERE id = v_old.id;
    PERFORM public.app_log_verification(v_old.id, v_old.status, 'expired', 'Replaced by a newer verification', NULL);
  END LOOP;

  IF array_length(v_flags, 1) IS NULL THEN
    INSERT INTO public.professional_verifications
      (user_id, level, status, company_domain, email_hash, company_name, verified_at, expires_at)
    VALUES (p_user_id, 'work_email', 'active', v_domain, v_hash, v_company, now(), now() + interval '180 days')
    RETURNING id INTO v_id;
    PERFORM public.app_apply_verification(v_id);
    PERFORM public.app_log_verification(v_id, NULL, 'active', 'Work email code entered', jsonb_build_object('domain', v_domain, 'automatic', true));
    RETURN json_build_object('success', true, 'status', 'active', 'message', 'Work email verified.');
  END IF;

  INSERT INTO public.professional_verifications
    (user_id, level, status, company_domain, email_hash, company_name, flags)
  VALUES (p_user_id, 'work_email', 'pending_review', v_domain, v_hash, v_company, v_flags)
  RETURNING id INTO v_id;
  UPDATE public.users
     SET work_email_verified = false, work_verification_expires_at = NULL
   WHERE id = p_user_id AND work_email_verified IS TRUE;
  PERFORM public.app_recalc_trust(p_user_id);
  PERFORM public.app_log_verification(v_id, NULL, 'pending_review', 'Work email code entered, needs a review', jsonb_build_object('domain', v_domain, 'flags', v_flags));
  RETURN json_build_object('success', false, 'status', 'pending_review', 'review', true,
    'message', 'Your code was right. A reviewer will check this one before the badge shows, because '
      || CASE WHEN 'company_mismatch' = ANY (v_flags) THEN 'the email domain does not match the company on your profile.'
              ELSE 'this work email is already verified on another account.' END);
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_profile_review(p_note text DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_linkedin text;
  v_company text;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_open record;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'Sign in to continue.');
  END IF;
  SELECT role::text, btrim(coalesce(linkedin, '')) INTO v_role, v_linkedin FROM public.users WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'professional' THEN
    RETURN json_build_object('success', false, 'message', 'Profile review is for professionals.');
  END IF;
  IF v_linkedin !~* '^(https?://)?([a-z]+\.)?linkedin\.com/in/[^/\s]+' THEN
    RETURN json_build_object('success', false, 'message', 'Add your LinkedIn profile link to your profile first.');
  END IF;

  SELECT id, status INTO v_open FROM public.professional_verifications
   WHERE user_id = v_uid AND level = 'profile_review' AND status IN ('active', 'pending_review', 'needs_info')
   LIMIT 1;
  IF v_open.status = 'active' THEN
    RETURN json_build_object('success', false, 'message', 'Your profile is already reviewed.');
  ELSIF v_open.status = 'pending_review' THEN
    RETURN json_build_object('success', false, 'message', 'Your profile is already with a reviewer.');
  ELSIF v_open.status = 'needs_info' THEN
    UPDATE public.professional_verifications
       SET status = 'pending_review', user_note = v_note, profile_url = v_linkedin, updated_at = now()
     WHERE id = v_open.id;
    PERFORM public.app_log_verification(v_open.id, 'needs_info', 'pending_review', 'More information sent', NULL);
    RETURN json_build_object('success', true, 'status', 'pending_review', 'message', 'Sent to a reviewer.');
  END IF;

  IF (SELECT count(*) FROM public.professional_verifications
       WHERE user_id = v_uid AND level = 'profile_review' AND created_at > now() - interval '30 days') >= 3 THEN
    RETURN json_build_object('success', false, 'message', 'You have asked for a review 3 times this month. Try again later.');
  END IF;

  SELECT nullif(btrim(coalesce(company_name, '')), '') INTO v_company FROM public.profiles_professional WHERE user_id = v_uid;
  INSERT INTO public.professional_verifications (user_id, level, status, company_name, profile_url, user_note)
  VALUES (v_uid, 'profile_review', 'pending_review', v_company, v_linkedin, v_note)
  RETURNING id INTO v_id;
  PERFORM public.app_log_verification(v_id, NULL, 'pending_review', 'Profile review requested', NULL);
  RETURN json_build_object('success', true, 'status', 'pending_review', 'message', 'Sent to a reviewer.');
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_review_verification(p_id uuid, p_action text, p_note text DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v record;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_new text;
  v_title text;
  v_body text;
BEGIN
  IF v_admin IS NULL OR NOT public.is_admin() THEN
    RETURN json_build_object('success', false, 'message', 'Only admins can review verifications.');
  END IF;
  SELECT * INTO v FROM public.professional_verifications WHERE id = p_id FOR UPDATE;
  IF v IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'Verification not found.');
  END IF;

  IF p_action = 'approve' AND v.status IN ('pending_review', 'needs_info') THEN
    v_new := 'active';
    v_title := CASE WHEN v.level = 'work_email' THEN 'Work email verified' ELSE 'Profile reviewed' END;
    v_body := CASE WHEN v.level = 'work_email' THEN 'Your work email badge is now showing on your profile.'
                   ELSE 'Your profile now shows the Profile reviewed badge.' END;
  ELSIF p_action = 'reject' AND v.status IN ('pending_review', 'needs_info') THEN
    IF v_note IS NULL THEN RETURN json_build_object('success', false, 'message', 'Give a reason the person will see.'); END IF;
    v_new := 'rejected';
    v_title := 'Verification not approved';
    v_body := v_note;
  ELSIF p_action = 'needs_info' AND v.status = 'pending_review' THEN
    IF v_note IS NULL THEN RETURN json_build_object('success', false, 'message', 'Say what you need from the person.'); END IF;
    v_new := 'needs_info';
    v_title := 'We need a little more for your verification';
    v_body := v_note;
  ELSIF p_action = 'revoke' AND v.status = 'active' THEN
    IF v_note IS NULL THEN RETURN json_build_object('success', false, 'message', 'Give a reason the person will see.'); END IF;
    v_new := 'revoked';
    v_title := 'Verification removed';
    v_body := v_note;
  ELSE
    RETURN json_build_object('success', false, 'message', 'That action does not fit this verification''s current state.');
  END IF;

  UPDATE public.professional_verifications
     SET status = v_new,
         admin_note = coalesce(v_note, admin_note),
         reviewed_by = v_admin,
         reviewed_at = now(),
         verified_at = CASE WHEN v_new = 'active' THEN now() ELSE verified_at END,
         expires_at = CASE WHEN v_new = 'active' THEN now() + CASE WHEN v.level = 'work_email' THEN interval '180 days' ELSE interval '365 days' END ELSE expires_at END,
         reminded_at = CASE WHEN v_new = 'active' THEN NULL ELSE reminded_at END,
         updated_at = now()
   WHERE id = p_id;
  PERFORM public.app_apply_verification(p_id);
  PERFORM public.app_log_verification(p_id, v.status, v_new, coalesce(v_note, 'Admin ' || p_action), jsonb_build_object('action', p_action, 'level', v.level));
  INSERT INTO public.notifications (user_id, type, title, description, entity_type, entity_id)
  VALUES (v.user_id, 'system', v_title, v_body, 'system', p_id);
  RETURN json_build_object('success', true, 'status', v_new);
END;
$function$;

CREATE OR REPLACE FUNCTION public.run_verification_maintenance()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v record;
  v_reminded int := 0;
  v_expired int := 0;
BEGIN
  FOR v IN
    SELECT id, user_id, level FROM public.professional_verifications
     WHERE status = 'active' AND expires_at IS NOT NULL
       AND expires_at > now() AND expires_at <= now() + interval '30 days' AND reminded_at IS NULL
  LOOP
    UPDATE public.professional_verifications SET reminded_at = now(), updated_at = now() WHERE id = v.id;
    INSERT INTO public.notifications (user_id, type, title, description, entity_type, entity_id)
    VALUES (v.user_id, 'system',
            CASE WHEN v.level = 'work_email' THEN 'Your work email badge expires soon' ELSE 'Your profile review expires soon' END,
            CASE WHEN v.level = 'work_email' THEN 'Verify your work email again within 30 days to keep the badge.'
                 ELSE 'Ask for a new profile review within 30 days to keep the badge.' END,
            'system', v.id);
    v_reminded := v_reminded + 1;
  END LOOP;

  FOR v IN
    SELECT id, user_id, level FROM public.professional_verifications
     WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= now()
  LOOP
    UPDATE public.professional_verifications SET status = 'expired', updated_at = now() WHERE id = v.id;
    PERFORM public.app_apply_verification(v.id);
    PERFORM public.app_log_verification(v.id, 'active', 'expired', 'Verification period ended', NULL);
    INSERT INTO public.notifications (user_id, type, title, description, entity_type, entity_id)
    VALUES (v.user_id, 'system',
            CASE WHEN v.level = 'work_email' THEN 'Your work email badge has expired' ELSE 'Your profile review has expired' END,
            'Verify again in Settings to show the badge.', 'system', v.id);
    v_expired := v_expired + 1;
  END LOOP;

  RETURN jsonb_build_object('reminded', v_reminded, 'expired', v_expired);
END;
$function$;

CREATE OR REPLACE FUNCTION public.app_trg_company_change_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v record;
  v_company text := nullif(btrim(coalesce(NEW.company_name, '')), '');
BEGIN
  IF v_company IS NULL OR v_company IS NOT DISTINCT FROM nullif(btrim(coalesce(OLD.company_name, '')), '') THEN
    RETURN NEW;
  END IF;
  FOR v IN
    SELECT id FROM public.professional_verifications
     WHERE user_id = NEW.user_id AND level = 'work_email' AND status = 'active'
       AND NOT public.app_company_matches_domain(v_company, company_domain)
  LOOP
    UPDATE public.professional_verifications
       SET status = 'expired', admin_note = 'Company on the profile changed', updated_at = now()
     WHERE id = v.id;
    PERFORM public.app_apply_verification(v.id);
    PERFORM public.app_log_verification(v.id, 'active', 'expired', 'Company on the profile changed', jsonb_build_object('new_company', v_company));
    INSERT INTO public.notifications (user_id, type, title, description, entity_type, entity_id)
    VALUES (NEW.user_id, 'system', 'Verify your new work email',
            'You changed your company, so the old work email badge was removed. Verify your new work email in Settings.', 'system', v.id);
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_9_company_change_verification
  AFTER UPDATE OF company_name ON public.profiles_professional
  FOR EACH ROW EXECUTE FUNCTION public.app_trg_company_change_verification();

REVOKE ALL ON FUNCTION public.app_company_matches_domain(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_log_verification(uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_apply_verification(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_verification_maintenance() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_trg_company_change_verification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.request_profile_review(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_review_verification(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_company_matches_domain(text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_profile_review(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_verification(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.run_verification_maintenance() TO service_role;

SELECT cron.schedule('directrefer-daily-verification', '40 3 * * *', 'SELECT public.run_verification_maintenance()');

COMMIT;
