# DirectRefer PWA + performance audit (2026-12-14, branch `upgrade` @ ad65678)
Build: `vite build` into the scratchpad (dist-audit, plus dist-audit-sm with sourcemaps). Sizes are raw / gzip-9. No repo files changed.

## Ranked findings (highest impact first)

1. **Every user downloads the whole platform on every app load (unbounded queries)** - AppContext.tsx:417-423 runs fetchProfessionals + fetchReferrals + fetchConversations + fetchCandidates for every role on mount.
   - db.ts:233-235 selects ALL `profiles_professional` rows with no limit. db.ts:243-246 then sends `.in('id', userIds)` with every id, and that row includes email and mobile.
   - db.ts:1043-1056 (fetchCandidates) selects all referrals with no user filter, plus all open seekers and all open pros, then sends `.in()` with every collected id (db.ts:1098-1108).
   - db.ts:691-695 loads EVERY message of EVERY conversation (no limit) just to build the inbox.
   - Root cause: global lists were loaded into context instead of per-page paged queries. Once a few hundred users exist, the `.in()` URLs go past roughly 8 KB and return 414 errors. Fix: move each list to a React Query hook on its own page, using `.range()` pagination and server-side filters. Only run fetchCandidates for professionals and recruiters. Make the inbox an RPC or view that returns the last message and unread count per conversation, and load a thread's messages only when it opens.
2. **Duplicate and over-broad realtime fetches**
   - fetchConversations runs twice on every login: loadRealData (AppContext.tsx:420) and the effect at about AppContext.tsx:657 (`[user, roleLoaded]`). roleLoaded becomes true just before loadRealData's parallel fetch starts. Each run means conversations, then users, then all messages.
   - The `realtime-messages` channel listens to `messages` with `sender_id=neq.<me>` (AppContext.tsx:583-586), so the server checks every message insert on the platform for every connected client. Its handler also calls fetchConversations inside a setState updater (AppContext.tsx:620), which is a side effect.
   - Every referral UPDATE refetches the whole referral list (AppContext.tsx:647).
   - Cleanup is fine: removeChannel is called (AppContext.tsx:654-658).
   - Fix: delete the second effect. Use a server-side `conversation_id=in.(...)` filter, or one channel per open thread. Patch the updated referral row into state instead of refetching the list.
3. **Initial JS is about 2.4x larger than it needs to be.** index.html loads the entry `index-UalYgboJ.js` and modulepreloads react, supabase, ui and motion. That comes to **915 KB raw / 277 KB gz JS + 145 / 23 KB CSS** before any route loads.
   - Landing route total: **1076 / 329 KB gz JS** (+52 gz). Logged-in StudentDashboard: **1106 / 337 KB gz** (+60 gz). ProfessionalDashboard: +61 gz.
   - Cause (a): `db.ts` (83 KB of source) and `AppContext` (80 KB) sit in the entry chunk. The `loadDb()` dynamic import (AppContext.tsx:25) does nothing, because ErrorBoundary.tsx:4, vitals.ts:5, AppContext.tsx:21 and impersonation.ts:2 import `logClientError` / `logAdminAction` statically from db.ts. Fix: move those helpers into a small `lib/clientLog.ts`.
   - Cause (b): `vendor-motion` (124 / 41 KB gz) is preloaded because SessionTimeout.tsx:5 imports framer-motion statically, and 60 files use framer-motion. Fix: lazy-load SessionTimeout's dialog, or switch it to CSS.
   - Cause (c): the `manualChunks` setting in vite.config.ts:22-34 bundles cmdk, sonner, scroll-area, dropdown and tooltip into one 179 / 57 KB gz chunk that is always preloaded. Fix: remove the vendor-ui and vendor-motion groups so Rollup splits them by use.
   - Cause (d): Landing.tsx:31 imports `Logo` from `@/components/layout`, which drags the 68 / 20 KB gz layout chunk (sidebar, SmartFill, profileParser, useQueryHooks) onto the public landing page. Fix: move Logo into `atoms/`.
4. **pdfjs (424 / 126 KB gz) loads eagerly on three routes.** ResumePreview.tsx:6 imports `pdfjs-dist` statically, and Messages, ReferralInbox and StudentProfile import ResumePreview statically. Those routes cost +146 / +155 / +166 KB gz. Fix: use `await import('pdfjs-dist')` inside ResumePreview, as pdfText.ts:27 already does. recharts (503 / 131 KB gz), jspdf (377 / 123 KB) and html2canvas (196 / 46 KB) are already lazy (Charts.tsx, chartExport.ts). This is good.
5. **Offline fallback does not work.** sw.js:87-90 returns `caches.match('/')` when offline, but nothing ever puts `/` into the cache (there is no precache in `install`, sw.js:5-7). The result is undefined, and the browser shows its own error page. There is no offline page. Fix: precache `/` (or a `/offline.html`) during `install` with `cache.addAll`.
6. **The service worker caching strategy wastes bandwidth and never prunes.**
   - `/assets/*` are content-hashed and served with `immutable` (vercel.json:26-29), but sw.js:36-48 uses stale-while-revalidate, so every load fetches every chunk from the network a second time.
   - ASSET_CACHE `v4` is never versioned per deploy, so old hashed chunks pile up forever.
   - IMAGE_CACHE (sw.js:53-66) is cache-first forever for same-origin icons and logos, so a new logo never reaches existing users. A failed image becomes an empty 408 response.
   - Good: Supabase, googleapis and gstatic are bypassed (sw.js:29-31), so no authenticated data is cached. Navigation is network-first, so there is no stale-index.html risk.
   - Fix: use cache-first for `/assets/`, and drop cache entries that are not in the current build manifest, or use vite-plugin-pwa / Workbox `precacheAndRoute` with a revision. Version IMAGE_CACHE.
7. **Push notifications are not implemented.**
   - sw.js has no `push`, `notificationclick` or `SHOW_NOTIFICATION` handler.
   - notifications.ts:30-33 subscribes with `applicationServerKey: undefined`, which Chrome rejects. There is no VAPID key, no subscription stored server-side and no sending edge function.
   - `initializePushNotifications` and `registerServiceWorker` are never called, so `swRegistration` is always null. showNotification (notifications.ts:79-96) therefore uses `new Notification()`, which throws "Illegal constructor" on Android Chrome and is swallowed silently. Result: no notifications on mobile and none while the app is closed.
   - AppContext.tsx:552 asks for notification permission on mount with no user gesture. Chrome shows a quiet prompt, Safari ignores it, and it is bad UX.
   - Fix: use `reg.showNotification()` from `navigator.serviceWorker.ready`; add `push` and `notificationclick` (focus or open the entity URL) handlers to sw.js; add VAPID keys, a `push_subscriptions` table and an edge function that sends from `notify_user`; and ask for permission from a button.
8. **iOS standalone layout is broken at the top.** index.html:14 sets `black-translucent` and index.html:5 sets `viewport-fit=cover`, but nothing in src uses `safe-area-inset-top`. The sticky headers (layout.tsx:445, Landing.tsx:522) sit under the status bar and notch.
   - The bottom inset is applied twice: once on the body (index.css:429-432) and again by main (`pb-[calc(64px+env(...))]`, layout.tsx:531).
   - There are no `apple-touch-startup-image` links, so launch shows a blank splash.
   - Fix: add `pt-[env(safe-area-inset-top)]` to the sticky headers, remove the body padding, and generate startup images (or accept a plain splash).
9. **Manifest gaps** (public/manifest.json):
   - The only 512 icon is `purpose: "maskable"` and there is no 512 `any` icon, so the Android splash and install UI fall back to the 192 icon.
   - `logo-emblem.webp` claims `sizes: "any"`, but it is 256x192 and not square (`any` is for SVG).
   - pwa-icon.png is RGBA with the glyph reaching about 48% of the radius. That is at the edge of the maskable safe zone, and the transparent background will show the launcher's colour.
   - Add `any` 192 and 512 icons and a separate opaque maskable 512 with about 20% padding.
   - The only screenshot is the 1200x630 OG card (`wide`). Add 1-3 `narrow` mobile screenshots to get Chrome's richer install sheet.
   - All three shortcuts are job-seeker URLs, which are wrong for professionals and recruiters, and they have no icons.
   - `orientation: portrait-primary` locks tablets.
   - Colours are fine: `#0A0A0F` vs `--background: 240 6% 4%` (about #0A0A0B). There is no light-mode theme-color (index.html:7-8 are duplicates).
   - name, short_name, start_url, scope, display, id and lang are all present.
10. **The install prompt misses its event and nags.**
    - InstallPrompt is lazy (App.tsx:22) and only listens in useEffect (InstallPrompt.tsx:43), so `beforeinstallprompt` often fires before the chunk loads and Android never shows the banner. Fix: capture the event in sw-register.js or main.tsx and store it globally.
    - It shows to anonymous first-time landing visitors after 3-5 s and stacks with the cookie banner and bottom nav.
    - Dismissing it hides it permanently (InstallPrompt.tsx:84).
    - On iOS it also shows in Chrome and in-app webviews (for example LinkedIn) with "Safari toolbar" instructions (InstallPrompt.tsx:116).
    - Fix: show it after login or after a meaningful action, retry 30 days after a dismissal, and gate iOS on Safari.
11. **Update flow is acceptable.** useVersionCheck.ts:7-20 polls `/index.html` (no-store) every 5 minutes and shows a Refresh toast. sw.js skips waiting and claims clients immediately (sw.js:6, 24), so the `SKIP_WAITING` handler is unused. lazyWithRetry reloads once on a chunk 404. Minor issues: it polls in background tabs too (use `visibilitychange`), and it never calls `reg.update()`.
12. **Fonts.** main.tsx:5-13 imports 9 @fontsource weights (Inter 400-900, Jakarta 600-800). Each @font-face file downloads only when used, so in practice up to about 7 woff2 files (Inter about 23 KB each, Jakarta about 12 KB) load on Landing. Inter 800 and 900 are never used: `font-extrabold` only appears with `.font-display` (Jakarta), and there is no `font-black`. Fix: drop Inter 800 and 900, and preload the 1-2 hero weights.
13. **Images are small.** public/ holds pwa-icon.png 70 KB, og-image 21 KB, pwa-icon-192 15 KB, apple-touch-icon 13 KB and logo-emblem.webp 11 KB. Compressing pwa-icon.png (to about 20 KB) is the only real win. vercel.json gives no long cache to /manifest.json or the icons; Vercel's default is fine.

## PLAN.md item 8 "Speed": checked and updated
- "framer-motion (127 KB) loads on every page because of SessionTimeout": **true**. It is 124 KB raw / 41 KB gz and is modulepreloaded. Landing uses it too, so only lazy-loading it helps Landing.
- "pdfjs is imported statically in ResumePreview": **true**. It is 424 / 126 KB gz on Messages, ReferralInbox and StudentProfile.
- "9 font weights load eagerly": **partly wrong**. All 9 are declared, but only the weights in use download, and 2 Inter weights are never used.
- "Initial JS and CSS about 1.08 MB": **confirmed**. Entry + preloads + CSS = 1.06 MB raw (300 KB gz). Landing in practice = 1.22 MB raw / 352 KB gz, and dashboard = 1.25 MB / 360 KB gz.
- Not in PLAN: db.ts and AppContext in the entry chunk; the always-preloaded vendor-ui chunk; Landing pulling in layout; and the data-loading problems in items 1-2, which are the biggest real-world cost.
