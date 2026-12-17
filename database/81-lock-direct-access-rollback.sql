-- Rollback for 81: restores the access exactly as it was on 2026-12-17.
BEGIN;
DROP POLICY IF EXISTS invites_select_own ON public.invites;
CREATE POLICY invites_select_merged ON public.invites
  FOR SELECT USING ((code IS NOT NULL) OR ((SELECT auth.uid()) = inviter_id));
GRANT SELECT ON public.invites TO anon;
GRANT EXECUTE ON FUNCTION public.increment_invite_uses(text) TO authenticated;
GRANT SELECT ON public.screening_criteria TO anon, authenticated;
CREATE POLICY tsa_insert_auth ON public.trust_score_adjustments
  FOR INSERT TO authenticated WITH CHECK (true);
GRANT INSERT ON public.trust_score_adjustments TO authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
