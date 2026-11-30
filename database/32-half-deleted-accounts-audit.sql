-- ============================================================================
-- 32-half-deleted-accounts-audit.sql — READ-ONLY (C4 follow-up)
-- ============================================================================
-- Finds accounts damaged by the OLD client-side delete loop (which deleted
-- per-table under RLS, hit errors mid-loop, and aborted before touching the
-- auth user) plus any other auth/public inconsistency.
--
-- Run in the Supabase SQL Editor (postgres role, RLS does not apply).
-- Makes ZERO writes. Nine probes, each tagged in the first column.
-- Run ONE probe at a time (highlight a block, then Run): the SQL Editor only
-- displays the LAST result grid, so earlier probes are easy to miss.
--
--   A1  auth user with NO public.users row      -> login lands on broken app
--   A2  public.users row with NO auth user      -> ghost row, cannot log in
--   A3  auth + users present but role profile
--       row missing                             -> classic old-loop fingerprint
--                                                  (profiles_* wiped, users +
--                                                  auth survived) OR a signup
--                                                  that never finished — the
--                                                   created_at column disambiguates
--   A4  orphaned child rows (rows referencing a
--       user id that is not in public.users)    -> should be 0 (FKs cascade)
--   A5  profile present, account > 7 days old,
--       zero rows in every old-loop target
--       table (notifications, bookmarks,
--       conversations, referrals)               -> HEURISTIC wipe candidate:
--                                                   eyeball this list
--
-- PII: A1/A2 select email. When pasting results back, id + counts + dates
-- are enough; emails optional.
-- ============================================================================

-- ── A1: auth users with no public.users row ────────────────────────────────
SELECT 'A1' AS probe,
       u.id,
       u.email,
       u.created_at,
       u.last_sign_in_at
  FROM auth.users u
  LEFT JOIN public.users p ON p.id = u.id
 WHERE p.id IS NULL
 ORDER BY u.created_at DESC;

-- ── A2: public.users rows with no auth user ────────────────────────────────
SELECT 'A2' AS probe,
       p.id,
       p.role,
       p.created_at
  FROM public.users p
  LEFT JOIN auth.users u ON u.id = p.id
 WHERE u.id IS NULL
 ORDER BY p.created_at DESC;

-- ── A3: auth + users present, role's profile row missing ────────────────────
-- (admins have no profile table by design and are excluded)
SELECT 'A3' AS probe,
       p.id,
       p.role,
       p.created_at,
       u.last_sign_in_at
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
 WHERE p.role <> 'admin'
   AND (
         (p.role = 'job_seeker'     AND NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker   x WHERE x.user_id = p.id))
      OR (p.role = 'professional'   AND NOT EXISTS (SELECT 1 FROM public.profiles_professional x WHERE x.user_id = p.id))
      OR (p.role = 'recruiter'      AND NOT EXISTS (SELECT 1 FROM public.profiles_recruiter    x WHERE x.user_id = p.id))
       )
 ORDER BY p.created_at DESC;

-- ── A4: orphaned child rows (expect ZERO rows across all parts) ─────────────
SELECT 'A4' AS probe, 'notifications' AS tbl, count(*) AS orphan_rows
  FROM public.notifications n
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = n.user_id)
UNION ALL
SELECT 'A4', 'bookmarks', count(*)
  FROM public.bookmarks b
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = b.user_id)
UNION ALL
SELECT 'A4', 'messages', count(*)
  FROM public.messages m
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = m.sender_id)
UNION ALL
SELECT 'A4', 'conversations', count(*)
  FROM public.conversations c
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = c.user_a_id)
    OR NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = c.user_b_id)
UNION ALL
SELECT 'A4', 'referrals', count(*)
  FROM public.referrals r
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = r.requester_id)
    OR NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = r.professional_id)
UNION ALL
SELECT 'A4', 'profiles_job_seeker', count(*)
  FROM public.profiles_job_seeker x
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = x.user_id)
UNION ALL
SELECT 'A4', 'profiles_professional', count(*)
  FROM public.profiles_professional x
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = x.user_id)
UNION ALL
SELECT 'A4', 'profiles_recruiter', count(*)
  FROM public.profiles_recruiter x
 WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = x.user_id);

-- ── A5: HEURISTIC wipe candidates ───────────────────────────────────────────
-- profile EXISTS (so A3 already covers the rest), account older than 7 days,
-- and ZERO rows in every table the old loop successfully wiped.
SELECT 'A5' AS probe,
       p.id,
       p.role,
       p.created_at,
       n.c  AS notifications,
       b.c  AS bookmarks,
       cv.c AS conversations,
       r.c  AS referrals
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.notifications x WHERE x.user_id = p.id) n
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.bookmarks    x WHERE x.user_id = p.id) b
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.conversations x WHERE x.user_a_id = p.id OR x.user_b_id = p.id) cv
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.referrals     x WHERE x.requester_id = p.id OR x.professional_id = p.id) r
 WHERE p.role = 'job_seeker'
   AND p.created_at < now() - interval '7 days'
   AND EXISTS (SELECT 1 FROM public.profiles_job_seeker x WHERE x.user_id = p.id)
   AND n.c = 0 AND b.c = 0 AND cv.c = 0 AND r.c = 0
 UNION ALL
SELECT 'A5',
       p.id,
       p.role,
       p.created_at,
       n.c, b.c, cv.c, r.c
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.notifications x WHERE x.user_id = p.id) n
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.bookmarks    x WHERE x.user_id = p.id) b
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.conversations x WHERE x.user_a_id = p.id OR x.user_b_id = p.id) cv
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.referrals     x WHERE x.requester_id = p.id OR x.professional_id = p.id) r
 WHERE p.role = 'professional'
   AND p.created_at < now() - interval '7 days'
   AND EXISTS (SELECT 1 FROM public.profiles_professional x WHERE x.user_id = p.id)
   AND n.c = 0 AND b.c = 0 AND cv.c = 0 AND r.c = 0
 UNION ALL
SELECT 'A5',
       p.id,
       p.role,
       p.created_at,
       n.c, b.c, cv.c, r.c
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.notifications x WHERE x.user_id = p.id) n
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.bookmarks    x WHERE x.user_id = p.id) b
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.conversations x WHERE x.user_a_id = p.id OR x.user_b_id = p.id) cv
  CROSS JOIN LATERAL (SELECT count(*) AS c FROM public.referrals     x WHERE x.requester_id = p.id OR x.professional_id = p.id) r
 WHERE p.role = 'recruiter'
   AND p.created_at < now() - interval '7 days'
   AND EXISTS (SELECT 1 FROM public.profiles_recruiter x WHERE x.user_id = p.id)
   AND n.c = 0 AND b.c = 0 AND cv.c = 0 AND r.c = 0
 ORDER BY 4 DESC;

-- ── A6: contradiction probe for the 14 A5 candidates ───────────────────────
-- Run this block on its own (highlight -> Run).
-- Reading:
--   last_sign_in ~ created_at AND all counts 0   -> dormant signup (benign)
--   messages_sent > 0 while A5 conversations = 0 -> conversations DELETE
--       policy drifted -> old-loop damage CONFIRMED
--   other counts > 0 while A5 tables all 0       -> suspicious wipe
SELECT 'A6' AS probe, p.id, p.role, p.created_at, u.last_sign_in_at,
       (SELECT count(*) FROM applications a            WHERE a.candidate_id = p.id) AS applications,
       (SELECT count(*) FROM messages m                WHERE m.sender_id   = p.id) AS messages_sent,
       (SELECT count(*) FROM jobs j                    WHERE j.recruiter_id = p.id) AS jobs_posted,
       (SELECT count(*) FROM verification_requests v   WHERE v.user_id     = p.id) AS verification_requests,
       (SELECT count(*) FROM profile_history h         WHERE h.user_id     = p.id) AS profile_history_rows,
       (SELECT count(*) FROM error_logs e              WHERE e.user_id     = p.id) AS error_logs_rows
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
 WHERE p.id IN (
   '2e1e2973-6dd5-4088-adad-0a6cc3c608a6','0b9fdae0-761f-4fd7-9111-7587e3a2b8d8',
   '814f21ac-0582-45ad-b6dc-51254ce28879','13fee58f-6772-4c81-bcb5-0dac875756f7',
   '1b72fb48-8032-49b4-ad0d-6b73cbf9e78d','b6e4b6f2-053b-4477-b789-2598d99e71f8',
   '39a9c76e-da37-4d40-897e-ac4e4f12c433','7fd2182f-9a4d-4c52-9cf4-a249c4e5123e',
   '35978a38-7e39-4fa2-9844-11f0b233b802','2e02b163-8ca6-4bfb-98fc-335f308c39f9',
   '8fd79cf0-2712-45ea-9684-c3f2c7b89bc1','3945d42f-bdd3-4ae6-9792-51a3e4b14754',
   '24d81610-2b6f-4462-8a1e-2b463f424a2e','1baef71f-c619-4f1f-b4b8-ac6ff9bc24e8')
 ORDER BY p.created_at DESC;

-- ── A7: disambiguate A6's two outliers ─────────────────────────────────────
-- 2e02b163: last_sign_in (2026-08-08) PREDATES users.created_at (2026-08-26).
-- 3945d42f: active recruiter (control row).
-- Reading:
--   auth_created ~ users_created -> public row never recreated; the odd
--       last_sign_in is a restore/import artifact (benign)
--   users_created >> auth_created -> public row was deleted and re-created
--       AFTER the auth user -> old-loop fingerprint, investigate further
--   users_updated_at recent with zero activity -> row touched without login
SELECT 'A7' AS probe,
       u.id,
       u.created_at     AS auth_created_at,
       p.created_at     AS users_created_at,
       p.updated_at     AS users_updated_at,
       p.deleted_at     AS users_deleted_at,
       u.last_sign_in_at
  FROM public.users p
  JOIN auth.users u ON u.id = p.id
 WHERE p.id IN ('2e02b163-8ca6-4bfb-98fc-335f308c39f9',
                '3945d42f-bdd3-4ae6-9792-51a3e4b14754')
 ORDER BY p.created_at DESC;

-- ── A8: close the 2e02b163 anomaly + full A1-A4 scale (one grid) ───────────
-- (2026-11-30: v1 of this probe errored 42703 — LIVE profiles_job_seeker has
--  NO created_at column although repo schema.sql:267 defines it. Second live
--  drift found, after state_history's out-of-band to_state/from_state.
--  Informational: recorded for the report. profile_updated_at exists per the
--  Postgres hint, and this account has zero activity ever, so updated_at ≈
--  creation time for its profile row.)
--
-- Normal signup fingerprint (proven by A7's control row): public.users row
-- is created in the SAME instant as the auth user (parallel inserts at
-- signup). 2e02b163's users row is 18 days late with no re-authentication
-- -> the original row did not survive; something re-created it on 2026-08-26
-- from a session that never re-logged-in (refresh-token restore).
--
-- This one statement decides:
--   accounts_users_row_late = 1     -> isolated event (account-specific
--                                       delete + heal -> old-loop casualty)
--   accounts_users_row_late = many  -> systemic (mass backfill OR a signup
--                                       bug that silently failed for many)
--   profile_updated_at ~ 2026-08-08 -> profile SURVIVED the users-row
--                                       deletion (live FK did not cascade)
--   profile_updated_at ~ 2026-08-26 -> whole public side rebuilt that day
--   users_last_login_at ~ 2026-08-26-> ensureUserRow re-inserted the row
--   a1/a2/a3 > 0                    -> run probes A1/A2/A3 for the id lists
--   a4_*                            -> expect ALL ZERO (orphaned child rows)
--   pjs_columns_live                -> full live column list of the drifted
--                                       profile table (compare to schema.sql)
SELECT 'A8' AS probe,
       (SELECT updated_at FROM public.profiles_job_seeker
         WHERE user_id = '2e02b163-8ca6-4bfb-98fc-335f308c39f9') AS profile_updated_at,
       (SELECT last_login_at FROM public.users
         WHERE id = '2e02b163-8ca6-4bfb-98fc-335f308c39f9') AS users_last_login_at,
       (SELECT count(*) FROM auth.users u
          JOIN public.users p ON p.id = u.id
         WHERE abs(extract(epoch FROM p.created_at - u.created_at)) > 60)
                                                        AS accounts_users_row_late,
       (SELECT count(*) FROM public.users
         WHERE created_at >= '2026-08-26' AND created_at < '2026-08-27')
                                                        AS users_rows_created_aug26,
       (SELECT count(*) FROM public.users WHERE created_at < '2026-08-26')
                                                        AS users_rows_older,
       (SELECT count(*) FROM public.users)              AS users_total,
       (SELECT count(*) FROM auth.users)                AS auth_total,
       (SELECT count(*) FROM auth.users u JOIN public.users p ON p.id = u.id)
                                                        AS matched,
       (SELECT count(*) FROM auth.users u
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = u.id))
                                                        AS a1_auth_without_users,
       (SELECT count(*) FROM public.users p
         WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.id))
                                                        AS a2_users_without_auth,
       (SELECT count(*) FROM public.users p
         WHERE p.role <> 'admin'
           AND ( (p.role = 'job_seeker'   AND NOT EXISTS (SELECT 1 FROM public.profiles_job_seeker   x WHERE x.user_id = p.id))
              OR (p.role = 'professional' AND NOT EXISTS (SELECT 1 FROM public.profiles_professional x WHERE x.user_id = p.id))
              OR (p.role = 'recruiter'    AND NOT EXISTS (SELECT 1 FROM public.profiles_recruiter    x WHERE x.user_id = p.id)) ))
                                                        AS a3_profile_missing,
       (SELECT count(*) FROM public.notifications n
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = n.user_id))
                                                        AS a4_notifications,
       (SELECT count(*) FROM public.bookmarks b
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = b.user_id))
                                                        AS a4_bookmarks,
       (SELECT count(*) FROM public.messages m
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = m.sender_id))
                                                        AS a4_messages,
       (SELECT count(*) FROM public.conversations c
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = c.user_a_id)
            OR NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = c.user_b_id))
                                                        AS a4_conversations,
       (SELECT count(*) FROM public.referrals r
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = r.requester_id)
            OR NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = r.professional_id))
                                                        AS a4_referrals,
       (SELECT string_agg(column_name::text, ',' ORDER BY column_name)
          FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'profiles_job_seeker')
                                                        AS pjs_columns_live;

-- ── A9: id lists for the two remaining C4 anomalies (one grid) ─────────────
-- A8 found: a1_auth_without_users = 1 — an auth user with NO public.users
-- row, i.e. the half-deleted fingerprint (auth survives, entire public side
-- gone; a4's profiles-orphan = 0 proves no profile survived either) — and
-- accounts_users_row_late = 2 (2e02b163 + ONE unidentified account).
-- This lists both populations so C4 can close:
--   kind='a1_auth_only'  -> uid/email/created/last-sign-in of the auth-only
--                            account (extra1 = last_sign_in_at)
--   kind='late_users_row'-> every account whose public.users row was created
--                            >60s away from its auth user
--                            (extra1 = role, extra2 = users.last_login_at)
SELECT kind, uid, email, auth_created_at, users_created_at, extra1, extra2
  FROM (
        SELECT 'a1_auth_only' AS kind,
               u.id::text AS uid,
               u.email::text AS email,
               u.created_at::text AS auth_created_at,
               NULL::text AS users_created_at,
               u.last_sign_in_at::text AS extra1,
               NULL::text AS extra2
          FROM auth.users u
         WHERE NOT EXISTS (SELECT 1 FROM public.users p WHERE p.id = u.id)

        UNION ALL
        SELECT 'late_users_row',
               u.id::text,
               u.email::text,
               u.created_at::text,
               p.created_at::text,
               p.role::text,
               p.last_login_at::text
          FROM auth.users u
          JOIN public.users p ON p.id = u.id
         WHERE abs(extract(epoch FROM p.created_at - u.created_at)) > 60
      ) t
 ORDER BY kind, auth_created_at;
