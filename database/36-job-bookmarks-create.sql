-- ============================================================================
-- 36 FIX — create job_bookmarks  (audit C6)
-- ============================================================================
-- Run ONLY after 36-job-bookmarks-preflight.sql has been pasted and reviewed.
-- Idempotent + guarded: CREATE TABLE IF NOT EXISTS, guarded policy creation,
-- idempotent grants/revokes. Running it twice is a no-op.
-- Client consumers (after deploy):
--   src/pages/RecruiterJobs.tsx  BrowseJobsView — fetch + toggle
--   src/pages/JobDetail.tsx      mount check + toggle
--
-- Account-deletion safety (31-delete-account-rpc.sql):
--   user_id references public.users with ON DELETE CASCADE -> the RPC's FK
--   blocker loop skips it (line 153), so delete_my_account stays unblocked.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.job_bookmarks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_id     UUID NOT NULL REFERENCES public.jobs(id)  ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT job_bookmarks_user_job_key UNIQUE (user_id, job_id)
);

ALTER TABLE public.job_bookmarks ENABLE ROW LEVEL SECURITY;

-- RLS: own rows only (matches the bookmarks table's policy set)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname = 'public' AND tablename = 'job_bookmarks'
                   AND policyname = 'job_bookmarks_select_own') THEN
    CREATE POLICY "job_bookmarks_select_own" ON public.job_bookmarks
      FOR SELECT TO authenticated USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname = 'public' AND tablename = 'job_bookmarks'
                   AND policyname = 'job_bookmarks_insert_own') THEN
    CREATE POLICY "job_bookmarks_insert_own" ON public.job_bookmarks
      FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname = 'public' AND tablename = 'job_bookmarks'
                   AND policyname = 'job_bookmarks_delete_own') THEN
    CREATE POLICY "job_bookmarks_delete_own" ON public.job_bookmarks
      FOR DELETE TO authenticated USING (user_id = auth.uid());
  END IF;
END $$;

-- Tight grants: authenticated gets exactly what the app uses; anon none.
-- (Supabase default privileges would otherwise hand INSERT/UPDATE to anon
-- and UPDATE to authenticated — revoke-all first, then the precise set.)
REVOKE ALL ON public.job_bookmarks FROM anon, PUBLIC, authenticated;
GRANT SELECT, INSERT, DELETE ON public.job_bookmarks TO authenticated;

NOTIFY pgrst, 'reload schema';
