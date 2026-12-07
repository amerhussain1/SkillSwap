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
- **Admin** — Next.js 16, TypeScript, Tailwind CSS, `@supabase/ssr`, Playwright.
- **Backend** — Supabase: Postgres + RLS + security-definer RPCs, Realtime, Edge
  Function `recommend-matches` (Google Gemini), migrations in `supabase/migrations`.
- **Shared** — `packages/shared`: types, Zod schemas, constants, deterministic
  matching helpers.

## Quick start

```powershell
Copy-Item .env.example .env   # fill values
npm run install:all
npm run shared:build
npm run mobile:start           # then, in another terminal: npm run mobile:android
npm run admin:dev              # http://localhost:3000
```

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
