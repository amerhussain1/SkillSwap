# SkillSwap Admin Dashboard

Separate web admin dashboard for SkillSwap (Next.js 15 + TypeScript, App
Router). It talks to the **same Supabase project** as the mobile app
(`vvfemucrcnixcuflmubo`) and reads/writes admin data **only** through the
`admin_*` security-definer RPCs in
`supabase/migrations/20261207090300_admin_functions.sql`, which check
`is_admin(auth.uid())` server-side on every call.

## What it does

- `/login` — email/password admin sign-in, then `am_i_admin()` verification.
- `/` — overview stats from `admin_stats()`.
- `/users` — search users, view safe profile info (**no phone numbers**),
  activate/deactivate with confirmation (writes an audit log row).
- `/requests` — connection requests with status filter.
- `/sessions` — learning sessions with status filter and both
  participants' confirmations.
- `/reviews` — read-only moderation view (see note below).
- `/audit` — admin audit log.

## Security model

- Admin role comes **only** from the `admin_users` table (see
  `ADMIN_BOOTSTRAP.md`). There is no "make me admin" button and no
  client-editable admin flag.
- Route protection is enforced twice: Next.js middleware checks the
  session + `am_i_admin()` on every request, and every admin page calls
  `requireAdmin()` server-side before fetching data. The data RPCs
  themselves re-check admin status, so bypassing the UI still yields no
  data.
- Only `NEXT_PUBLIC_` Supabase values are used in the browser. **The
  service-role key is never used, imported, or referenced anywhere in
  this app.**
- Phone numbers are never returned by any admin RPC, so they cannot
  leak through this dashboard.

## Setup

```bash
cd apps/admin
cp .env.example .env.local   # then fill NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev                  # http://localhost:3000
```

The shared package must be built once (root `npm run install:all` does
this, or `npm --prefix packages/shared run build`).

## Commands

| Command           | What it does                          |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Start the dev server                  |
| `npm run build`   | Production build                      |
| `npm run start`   | Serve the production build            |
| `npm run lint`    | ESLint (Next.js flat config)          |
| `npm run typecheck` | `tsc --noEmit`                      |
| `npm test`        | Pure-helper unit tests (`node --test`)|

Root shortcuts (`npm run admin:dev`, `admin:build`, `admin:lint`,
`admin:typecheck`, `admin:test`) run the same scripts.

## Reviews moderation — read-only, by design

There is no flag/hide RPC for reviews in the database, so the Reviews
page is a read-only moderation view and says so in the UI. Adding
hide/flag would need a new migration + RPC first; it must never be done
by hiding rows in the browser alone.

## Known type drift (shared package vs RPCs)

`packages/shared/src/types.ts` `AdminStats` and `AdminSessionRow` do not
match what the admin RPCs actually return (different field names:
`admin_stats()` returns `onboarded_users`, `reviews_count`,
`requests_today`, …; `admin_list_sessions()` returns
`requester_confirmed_at` / `recipient_confirmed_at` timestamps, not
booleans). This app reuses the shared types where they match and defines
RPC-exact local types in `src/lib/admin.ts` where they diverge. The
shared types should be updated to match the RPCs when the shared package
is next touched.
