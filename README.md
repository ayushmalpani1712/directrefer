# DirectRefer

A referral platform: job seekers ask verified professionals to refer them for open roles. Live at https://www.directrefer.in.

React 19, TypeScript, Vite, Tailwind and shadcn/ui on the front end; Supabase (Postgres, Auth, Storage) behind it; a few Vercel functions in `api/` for work that needs server secrets.

## Run it locally

1. Install Node 22 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in at least `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never commit `.env*` files except the example.
4. `npm run dev` and open the address it prints.

The `api/` functions only run on Vercel (or with `vercel dev`). Without them, password-reset emails, referral emails, work-email codes, private file links and account deletion will not work locally.

## Checks before every commit

```
npx vitest run
npx tsc -p tsconfig.app.json --noEmit
npx eslint src api --quiet
npm run build
npx playwright test -c playwright.visual.config.ts
```

The last command compares the login page pixel by pixel against the approved screenshots. It must pass unchanged.

## Environment variables

See `.env.example`. `VITE_*` values are built into the browser bundle, so only public values may use that prefix. Server-only values (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_WEBHOOK_SECRET`) belong in Vercel project settings only.

## Database

- There is one Supabase project and it is production. Treat every change as a live change.
- Migrations are numbered SQL files in `database/`. Each change that is not trivial has a matching `*-rollback.sql` and a dry-run test in `database/tests/` that runs the change inside `BEGIN ... ROLLBACK` and reports its checks without keeping anything.
- Back up before applying anything: `powershell -File scripts/backup.ps1` (needs the Supabase CLI linked to the project). It writes roles, schema and data to `Documents\DirectRefer-backups\<date>`. Storage files are not included.
- Apply with `npx supabase db query --linked -f database/<file>.sql`, then run its dry-run test again to confirm.
- New columns on `users` or `profiles_job_seeker` must be granted to `authenticated` explicitly, because those tables use column-level grants.

## Deploy

Vercel deploys `main` to production automatically. Work happens on a branch, goes through a pull request, and is merged only after review.

## Roll back

- **App:** in the Vercel dashboard, open Deployments, pick the last good production deployment and choose "Promote to Production" (or `vercel promote <deployment-url>`). This does not touch the database.
- **Database:** run the migration's rollback file (`database/<n>-*-rollback.sql`) with the same `db query` command. If a rollback file is missing, restore the affected tables from the latest backup folder.

## Layout

- `src/pages`: one file per screen.
- `src/components/ds`: design-system components (use these first); `src/components/ui`: shadcn primitives.
- `src/context`: auth and app state.
- `src/lib`: data access (`db.ts`), rules and helpers, each with tests next to it.
- `api/`: Vercel functions, documented in `api/README.md`.
- `database/`: migrations, rollbacks and dry-run tests.
