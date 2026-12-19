-- Rollback for migration 100: remove accept_terms().
-- Acceptances already recorded stay in users.terms_accepted_at and
-- users.privacy_accepted_at. Deploy the app without the consent screen first,
-- or people with no record will see "We could not save your answer".

BEGIN;

DROP FUNCTION public.accept_terms();

COMMIT;
