-- READ-ONLY. Changes nothing. Paste into Supabase > SQL Editor and run.
-- Answers: can a signed-in user change their own verification flags?

-- 1. UPDATE rules on public.users (look for one using auth.uid() = id with no column limits)
SELECT policyname, cmd, roles, qual AS using_expr, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users' AND cmd IN ('UPDATE', 'ALL')
ORDER BY policyname;

-- 2. Column-level UPDATE rights for signed-in users on the sensitive columns
--    (rows here = the authenticated role may update that column)
SELECT column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'users'
  AND grantee = 'authenticated' AND privilege_type = 'UPDATE'
  AND column_name IN ('email_verified', 'phone_verified', 'verified',
                      'professional_verified', 'work_email_verified',
                      'recruiter_verified', 'trust_score', 'role')
ORDER BY column_name;

-- 3. Triggers on public.users that might block those changes
SELECT t.tgname AS trigger_name, p.proname AS function_name,
       position('email_verified' IN pg_get_functiondef(p.oid)) > 0 AS mentions_email_verified,
       position('phone_verified' IN pg_get_functiondef(p.oid)) > 0 AS mentions_phone_verified
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE t.tgrelid = 'public.users'::regclass AND NOT t.tgisinternal
ORDER BY t.tgname;

-- Reading the result:
--   Self-verification IS possible if (1) shows an own-row UPDATE rule,
--   (2) lists email_verified / phone_verified, and (3) shows no trigger
--   that mentions them.
