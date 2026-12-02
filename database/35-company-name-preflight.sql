-- ============================================================================
-- 35 PREFLIGHT — company_name NOT NULL with no default  (audit C10)
-- ============================================================================
-- WHY: live rejects the ensure-row upserts in src/context/AppContext.tsx
--   - line 391  profiles_professional  .upsert({ user_id })
--   - line 398  profiles_recruiter     .upsert({ user_id })
-- with 400 / 23502 "null value in column company_name of relation
-- profiles_professional" (reproduced live on 2026-12-01 against the deployed
-- app; the target row already had a company_name — NOT NULL fires because the
-- upsert omits the column entirely).
--
-- Repo schema (v2-schema/schema.sql:162 and :314) declares
--   company_name TEXT            -- nullable
-- so live's NOT NULL is out-of-band drift, same class as state_history.to_state.
--
-- READ-ONLY. Run in SQL editor, paste the full result.
-- Run order: 35-preflight -> (paste) -> 35-default -> 35-postcheck
-- ============================================================================

-- P1. current state of company_name on both profile tables
SELECT 'P1' AS probe,
       c.table_name,
       c.is_nullable,
       COALESCE(c.column_default, '<none>') AS column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name IN ('profiles_professional', 'profiles_recruiter')
  AND c.column_name = 'company_name'
ORDER BY c.table_name;
-- EXPECT: is_nullable = 'NO' (that is what raises 23502),
--         column_default = '<none>'.
-- If is_nullable = 'YES' the 400 has another cause — STOP, paste anyway.

-- P2. every NOT NULL column without a default in the three profile tables
--     (the ensure-row upserts send ONLY user_id, so any other offender here
--      is a second latent 23502 waiting for a fresh account)
SELECT 'P2' AS probe,
       table_name,
       column_name,
       data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('profiles_professional', 'profiles_recruiter', 'profiles_job_seeker')
  AND is_nullable = 'NO'
  AND column_default IS NULL
  AND column_name <> 'user_id'   -- user_id is the PK; every upsert sends it
ORDER BY table_name, ordinal_position;
-- EXPECT before fix: company_name on profiles_professional (and possibly
-- profiles_recruiter). ANY OTHER ROW: report it — the fix targets company_name
-- only, and a second offender would keep the 400 alive.

-- P3. row counts + NULL audit (NOT NULL guarantees 0; belt and braces)
SELECT 'P3' AS probe,
       'profiles_professional' AS table_name,
       count(*)                                       AS total_rows,
       count(*) FILTER (WHERE company_name IS NULL)    AS null_company_name
FROM public.profiles_professional
UNION ALL
SELECT 'P3',
       'profiles_recruiter',
       count(*),
       count(*) FILTER (WHERE company_name IS NULL)
FROM public.profiles_recruiter;
-- EXPECT: null_company_name = 0 on both.
