# SkillSwap — Implementation Plan

> Living checklist. Updated after each phase. Status legend: `[x]` done & verified,
> `[~]` implemented but verification blocked, `[ ]` not started.
> Source of truth: `SKILLSWAP_MASTER.md`.

## Phase 0 — Discovery and plan

- [x] Inspect repository (empty except spec), git (not a repo → initialized), disk (~32 GB free).
- [x] Toolchain: Node 20.20.2, npm 10.8.2, Bun 1.4.2, Java 17, Git 2.56.0, Supabase CLI 3.5.0.
- [x] Android SDK: platforms 31/35/36, build-tools 35/36, NDK 27/30, emulator, adb 37; AVDs `Pixel_7a`, `Medium_Tablet`.
- [x] Confirm hosted Supabase project reachable (`vvfemucrcnixcuflmubo` → HTTP 401 without key = exists).
- [x] Create plan + architecture + schema + security + setup + testing docs.
- [x] Create `.env.example`; `.gitignore` secret protections; initialize git.
- [ ] **Owner input required** (see Blockers): `.env` values, Supabase login/link (direct hosted DB, no Docker).

## Phase 1 — Monorepo foundation

- [x] Root orchestration scripts, shared package, env loading, ignore rules.
- [x] Mobile app scaffold (React Native CLI 0.81.5 + TypeScript).
- [x] Admin app scaffold (Next.js 16 App Router + TypeScript + Tailwind).
- [x] Shared package (types, Zod schemas, constants) compiled to `dist`.
- [ ] Navigation shell + design tokens + reusable UI components.
- [ ] Lint/format/typecheck configs pass.

## Phase 2 — Supabase foundation

- [x] `supabase/config.toml`, migration set, seed data.
- [x] Tables, constraints, indexes, enum types, triggers, security-definer RPCs.
- [x] RLS on every table + safe public views + private contact retrieval RPC.
- [x] Storage policy design (avatars bucket) if storage is used.
- [x] Realtime publication for notifications.
- [~] Direct hosted-DB verification (no Docker; blocked on CLI login + owner approval).
- [ ] Remote introspection/push (blocked: CLI login + owner approval).

## Phase 3 — Authentication and profile

- [x] Email sign-up/sign-in/reset/sign-out/session persistence.
- [x] Google Sign-In (native id-token → `signInWithIdToken`) + deep-link callback handling.
- [x] Onboarding gate + resumable onboarding.
- [x] Profile edit + skill catalogue + teach/learn management.
- [ ] Google OAuth end-to-end on emulator (blocked: Android OAuth client + SHA-1 + Supabase redirect config).

## Phase 4 — Matching

- [x] Deterministic client-side skill-overlap matching (safe public data only).
- [x] `recommend-matches` Edge Function with Gemini structured output, strict validation, timeout, fallback, TTL cache, rate limiting.
- [ ] Live Edge Function deploy + secret (blocked: owner approval + GEMINI key).

## Phase 5 — Connections and contact privacy

- [x] Request send/cancel/accept/reject with DB-enforced invariants.
- [x] Contacts hidden until accepted; `get_connection_contact` security-definer RPC.
- [x] WhatsApp `wa.me` deep link after authorization + copy fallback.
- [x] RLS/authorization SQL tests authored.

## Phase 6 — Completion and ratings

- [x] Session created automatically on request acceptance (no scheduling fields).
- [x] Independent confirmation RPC; mutual-completion gate.
- [x] Review RPC + uniqueness/no-self/no-early rules; rating aggregates view.
- [x] Rating UI gated on both confirmations.

## Phase 7 — Dashboard and notifications

- [x] User dashboard aggregates.
- [x] In-app notifications + Realtime subscription + mark-read + badge.
- [x] Search/filters (skill, category, proficiency, language, learning mode).
- [x] Settings + theme (system/light/dark) + sign-out.
- [x] Account deletion documented as follow-up (no fake button).

## Phase 8 — Admin web dashboard

- [x] Secure Supabase auth, server-side admin verification via `admin_users` + RLS.
- [x] Overview stats, user search/activate/deactivate with audit log.
- [x] Requests/connections/sessions review, ratings moderation view, audit log.
- [x] Service-role key NOT used by browser or required by admin app.
- [x] Secure bootstrap procedure documented.

## Phase 9 — QA and hardening

- [ ] Shared Zod unit tests pass.
- [ ] Mobile Jest/RNTL tests pass.
- [ ] Admin Playwright tests pass (unauthorized redirect, login surface).
- [ ] TypeScript typecheck + lint pass (mobile & admin).
- [ ] Android debug build succeeds; APK generated.
- [ ] Secret scan clean; git status reviewed.
- [ ] RLS tests executed against a hosted/disposable DB (blocked until DB available).

## Phase 10 — Delivery

- [ ] Final feature checklist with tested/not-tested status.
- [ ] Exact run/build/test/APK commands.
- [ ] Remaining manual steps and owner approvals listed.

## Blockers / owner actions required

1. **Provide `.env` values** (create `.env` at repo root): `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`), `GOOGLE_WEB_CLIENT_ID`, `ANDROID_GOOGLE_CLIENT_ID`, rotated `GEMINI_API_KEY`. These were not present in the workspace.
2. **Supabase CLI login + link** (`supabase login`, `supabase link --project-ref vvfemucrcnixcuflmubo`) for read-only introspection and generated types. No hosted mutation will be run without explicit approval.
3. **Hosted database access** via `supabase link` / direct connection string — Docker Desktop is **not** used or required.
4. **Google OAuth Android client**: package name `com.skillswap.mobile`, SHA-1 of debug keystore (and release keystore later), plus Supabase Auth redirect URLs.
5. **Hosted migration deploy approval** after reviewing the dry-run.
6. **Edge Function deploy approval** + setting `GEMINI_API_KEY` as a Supabase secret.
7. **Initial admin bootstrap**: insert one row in `admin_users` for the owner's auth user id (SQL documented in SETUP.md).
