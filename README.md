# SkillSwap

Peer-to-peer skill exchange. People teach what they know and learn what they want,
find complementary partners with AI-assisted matching, connect, and arrange sessions
over WhatsApp. A separate web dashboard lets administrators moderate the platform.

> Full requirements: [`SKILLSWAP_MASTER.md`](./SKILLSWAP_MASTER.md).
> Architecture: [`ARCHITECTURE.md`](./ARCHITECTURE.md). Setup: [`SETUP.md`](./SETUP.md).
> Security: [`SECURITY.md`](./SECURITY.md). Testing: [`TESTING.md`](./TESTING.md).

## Stack

- **Mobile** — React Native CLI 0.81.5, TypeScript, React Navigation, TanStack Query,
  React Hook Form + Zod, Supabase Auth/Postgres/Realtime.
- **Admin** — Next.js 15.5.29, TypeScript, plain CSS, `@supabase/ssr`, `node --test` unit tests.
  (Earlier docs said Next.js 16 / Tailwind / Playwright — that was wrong; there is no
  Tailwind or Playwright setup in this repo.)
- **Backend** — Supabase: Postgres + RLS + security-definer RPCs, Realtime, Edge
  Function `recommend-matches` (Google Gemini), migrations in `supabase/migrations`.
- **Shared** — `packages/shared`: types, Zod schemas, constants, deterministic
  matching helpers.

## Quick start

```powershell
Copy-Item .env.example .env   # fill values (mobile + shared)
Copy-Item apps/admin/.env.example apps/admin/.env.local  # fill values (admin only)
npm run install:all
npm run shared:build
npm run mobile:start           # then, in another terminal: npm run mobile:android
npm run admin:dev              # http://localhost:3000
```

## Verification status (2026-12-08, branch `fix/complete-app-2026-12-08`)

Verified on this machine (Node v24.22.1): shared build + 12/12 tests; mobile
typecheck, lint (0 errors), 22/22 tests, Android JS bundle builds; admin
typecheck, lint, build, 5/5 tests; Edge Function `recommend-matches` 17/17
tests; secret scan clean. See `IMPLEMENTATION_PLAN.md` for the full table.

**Not yet verified live:** no `.env` exists in the repo, so no real Supabase
call has been tested; migrations and the Edge Function are not deployed
(owner approval needed); Google Sign-In needs the Android OAuth client +
SHA-1; the Android debug build needs a machine with Java 17 + Android SDK
(this VM has neither).

Build the APK:

```powershell
npm run android:apk
# apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

## Scope

In: email/Google auth, profiles & skills, AI matching, connection requests,
accepted-only contact reveal + WhatsApp, independent completion confirmation,
mutual-completion-gated reviews, user dashboard, in-app notifications, admin
dashboard.

Out (by design): chat, calls/video, scheduling/calendar, countdowns, payments,
marketplace/content hosting, WhatsApp Business API.
