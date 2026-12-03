-- ============================================================================
-- 48 FIX — add UNIQUE (user_id) to profile_drafts (autosave onConflict target)
-- ============================================================================
-- WHY: the client upserts with { onConflict: 'user_id' }
-- (src/hooks/useProfileDraft.ts:31) and PostgREST rejects it with
-- 42P10 "there is no unique or exclusion constraint matching the ON
-- CONFLICT specification" (reproduced live 2026-12-03, HTTP 400).
--
-- WHAT IT DOES, in order:
--   1. GUARD: skip everything if ANY single-column unique index on user_id
--      already exists (checked via pg_index — covers constraints AND bare
--      unique indexes, which PostgREST's ON CONFLICT also accepts).
--   2. DEDUPE: only if duplicates exist (P3 returned rows), delete all but
--      the newest copy per user_id (keep max updated_at, tie-break max id),
--      so UNIQUE can be added. RAISE NOTICE reports how many were removed.
--   3. ADD CONSTRAINT profile_drafts_user_id_key UNIQUE (user_id) — the
--      exact conflict key the client sends, single column, nothing else.
--   4. NOTIFY pgrst, 'reload schema' — REQUIRED: PostgREST caches unique
--      indexes in its schema cache, so without this the 400 would persist
--      until the cache refreshes.
--
-- GUARANTEES: RLS is not touched, no policies are created/changed/deleted,
-- no rows are added, existing rows are only removed in the (expected empty)
-- duplicate case. IDEMPOTENT: re-running hits the guard and changes nothing.
--
-- Run order: 48-preflight -> THIS FILE -> 48-postcheck.
-- ============================================================================

DO $draft_uq$
DECLARE
  v_has_uq boolean;
  v_dupes integer;
BEGIN
  -- 1. guard: does a single-column unique index on user_id already exist?
  SELECT EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a
      ON a.attrelid = i.indrelid
     AND a.attnum = ANY (i.indkey)
    WHERE n.nspname = 'public'
      AND c.relname = 'profile_drafts'
      AND i.indisunique
      AND i.indnkeyatts = 1
      AND a.attname = 'user_id'
  ) INTO v_has_uq;

  IF v_has_uq THEN
    RAISE NOTICE 'profile_drafts: unique index on (user_id) already exists — no change made';
    RETURN;
  END IF;

  -- 2. dedupe (expected 0 rows; keeps the newest copy per user_id)
  DELETE FROM public.profile_drafts p
  USING (
    SELECT user_id,
           (array_agg(id ORDER BY updated_at DESC, id DESC))[1] AS keep_id
    FROM public.profile_drafts
    GROUP BY user_id
    HAVING count(*) > 1
  ) d
  WHERE p.user_id = d.user_id
    AND p.id <> d.keep_id;
  GET DIAGNOSTICS v_dupes = ROW_COUNT;
  RAISE NOTICE 'profile_drafts: % duplicate row(s) removed (newest kept per user)', v_dupes;

  -- 3. the conflict key the client sends: exactly (user_id)
  ALTER TABLE public.profile_drafts
    ADD CONSTRAINT profile_drafts_user_id_key UNIQUE (user_id);
  RAISE NOTICE 'profile_drafts: UNIQUE (user_id) added as profile_drafts_user_id_key';

  -- 4. reload PostgREST schema cache so on_conflict starts working now
  NOTIFY pgrst, 'reload schema';
END
$draft_uq$;

-- (NOTIFY inside the DO block only fires on commit; this second NOTIFY after
-- the block covers editors that run statements one at a time.)
NOTIFY pgrst, 'reload schema';
