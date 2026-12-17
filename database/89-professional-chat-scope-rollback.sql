BEGIN;
DROP TRIGGER IF EXISTS trg_0_conversations_pro_scope ON public.conversations;
DROP FUNCTION IF EXISTS public.guard_professional_new_chat();
DROP FUNCTION IF EXISTS public.app_pro_chat_allowed(uuid);
COMMIT;
