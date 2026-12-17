-- Migration 89: APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18-before-89). A professional can start a new chat with a job seeker only if
-- that job seeker has asked them for a referral. Existing chats, chats started
-- by job seekers, recruiters and admins are unchanged.
-- Rollback: database/89-professional-chat-scope-rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.app_pro_chat_allowed(p_other uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT NOT (
    coalesce((SELECT role::text FROM public.users WHERE id = auth.uid()), '') = 'professional'
    AND coalesce((SELECT role::text FROM public.users WHERE id = p_other), '') = 'job_seeker'
    AND NOT EXISTS (
      SELECT 1 FROM public.referrals r
      WHERE r.requester_id = p_other AND r.professional_id = auth.uid()
    )
  );
$$;

REVOKE ALL ON FUNCTION public.app_pro_chat_allowed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_pro_chat_allowed(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_professional_new_chat()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF public.app_is_privileged() OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT public.app_pro_chat_allowed(CASE WHEN NEW.user_a_id = auth.uid() THEN NEW.user_b_id ELSE NEW.user_a_id END) THEN
    RAISE EXCEPTION 'You can message a job seeker once they ask you for a referral.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_0_conversations_pro_scope ON public.conversations;
CREATE TRIGGER trg_0_conversations_pro_scope BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.guard_professional_new_chat();

COMMIT;
