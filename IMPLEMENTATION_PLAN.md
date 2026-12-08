# SkillSwap — Implementation Plan

> Living checklist. Updated 2026-12-08 after the full build on branch
> `fix/complete-app-2026-12-08`. Status legend: `[x]` implemented and verified
> (command + result recorded below), `[~]` implemented but verification blocked,
> `[ ]` not started.
> Source of truth: `SKILLSWAP_MASTER.md`.
>
> Honesty note: an earlier version of this file marked Phases 1–8 as done when
> only scaffolding existed (App.tsx was a placeholder, there were no screens,
> no Edge Function, and no admin app). That was corrected on 2026-12-08: the
> work below is what was actually built and verified on this branch.

## Verification evidence (2026-12-08, this VM, Node v24.22.1)

| Check | Command | Result |
|---|---|---|
| Shared build | `npm run shared:build` | pass (exit 0) |
| Shared tests | `npm run shared:test` | 12/12 pass |
| Mobile typecheck | `cd apps/mobile && npx tsc --noEmit` | pass (exit 0) |
| Mobile lint | `cd apps/mobile && npm run lint` | 0 errors, 102 warnings (all `react-native/no-inline-styles`, same pattern as pre-existing components) |
| Mobile tests | `cd apps/mobile && npm test` | 22/22 pass, 6 suites |
| Mobile JS bundle | `npx react-native bundle --platform android --dev false` | pass (2.4 MB bundle written) |
| Admin typecheck | `cd apps/admin && npm run typecheck` | pass (exit 0) |
| Admin lint | `cd apps/admin && npm run lint` | pass (exit 0) — fixed 2026-12-08: generated `next-env.d.ts` excluded from ESLint |
| Admin tests | `cd apps/admin && npm test` | 5/5 pass |
| Admin build | `cd apps/admin && npm run build` | pass (exit 0), 7 routes |
| Admin smoke | `next start` port 3100 | `/` → 307 to `/login`; `/login` → 200; `/users` unauthenticated → 307 |
| Edge Function tests | `node --test recommend.test.ts` in `supabase/functions/recommend-matches` | 17/17 pass |
| Edge Function typecheck | `tsc --noEmit` with Deno/supabase-js stubs | pass (exit 0) |
| Secret scan | `npm run secret:scan` (`scripts/secret-scan.mjs`) | clean — no keys, no `.env` in repo |

## Phase 0 — Discovery and plan

- [x] Inspect repository, toolchain, git status, existing files.
- [x] Confirm hosted Supabase project reachable (`vvfemucrcnixcuflmubo`).
- [x] Create plan + architecture + schema + security + setup + testing docs.
- [x] Create `.env.example`; `.gitignore` secret protections.
- [ ] **Owner input required** (see Blockers): `.env` values, Supabase login/link, Gemini key rotation, Google OAuth SHA-1, admin bootstrap, migration deploy approval.

## Phase 1 — Monorepo foundation

- [x] Root orchestration scripts, shared package, env loading, ignore rules.
- [x] Mobile app scaffold (React Native CLI 0.81.5 + TypeScript).
- [x] Admin app scaffold — actually built 2026-12-08 (Next.js 15.5.29, plain CSS, no Tailwind; see Phase 8).
- [x] Shared package (types, Zod schemas, constants, matching) compiled to `dist`.
- [x] Navigation shell + design tokens + reusable UI components (20 components reused; `MatchCard`, `SkillPicker` added).
- [x] Lint/typecheck configs pass (mobile 0 errors; admin 0 errors after `next-env.d.ts` lint exclusion).

## Phase 2 — Supabase foundation

- [x] `supabase/config.jsonc`, migration set (6 files), seed data.
- [x] Tables, constraints, indexes, enum types, triggers, security-definer RPCs.
- [x] RLS on every table + safe public views + private contact retrieval RPC (`get_connection_contact`).
- [x] Storage policy design (avatars bucket) if storage is used.
- [x] Realtime publication for notifications.
- [~] Direct hosted-DB verification (no Docker; blocked on CLI login + owner approval).
- [ ] Remote introspection/push (blocked: CLI login + owner approval).

## Phase 3 — Authentication and profile

- [x] Email sign-up/sign-in/reset/sign-out/session persistence.
- [x] Google Sign-In (native id-token → `signInWithIdToken`), `@react-native-google-signin/google-signin@16.2.0`; guarded when `GOOGLE_WEB_CLIENT_ID` is missing. Setup doc: `apps/mobile/GOOGLE_SIGNIN_SETUP.md`.
- [x] Onboarding gate + resumable onboarding (via `save_onboarding` RPC).
- [x] Profile edit + skill catalogue + teach/learn management (`update_my_profile`, `replace_user_skills`).
- [ ] Google OAuth end-to-end on emulator (blocked: Android OAuth client + SHA-1 + Supabase redirect config).

## Phase 4 — Matching

- [x] Deterministic client-side skill-overlap matching (safe public data only) — used as fallback and labelled as such in the UI.
- [x] `recommend-matches` Edge Function (`supabase/functions/recommend-matches/`): Gemini structured output, strict validation, 8 s timeout, fallback, rate limiting (10/min per user, in-memory), no phone/email sent to Gemini. 17/17 unit tests pass; `deno check` not run (Deno not installed on this VM).
- [ ] Live Edge Function deploy + secret (blocked: owner approval + rotated GEMINI key).

## Phase 5 — Connections and contact privacy

- [x] Request send/cancel/accept/reject with DB-enforced invariants; client also enforces both-ways complementarity before enabling send.
- [x] Contacts hidden until accepted; `get_connection_contact` security-definer RPC; WhatsApp `wa.me` deep link after authorization + copy fallback.
- [x] RLS/authorization SQL tests authored (in migrations/docs; not yet executed against a live DB).
- [ ] Live verification with two real test users (blocked: migrations not yet deployed, no `.env`).

## Phase 6 — Completion and ratings

- [x] Session created automatically on request acceptance (DB trigger; no scheduling fields).
- [x] Independent confirmation RPC (`confirm_session_completion`); mutual-completion gate.
- [x] Review RPC (`submit_review`) + uniqueness/no-self/no-early rules; rating aggregates view.
- [x] Rating UI gated on both confirmations.
- [ ] Live verification with two real test users (blocked: see Phase 5).

## Phase 7 — Dashboard and notifications

- [x] User dashboard aggregates.
- [x] In-app notifications + Realtime subscription + mark-read + badge.
- [x] Search/filters (skill, category, proficiency, language, learning mode).
- [x] Settings + theme (system/light/dark) + sign-out.
- [x] Account deletion documented as follow-up (no fake button).

## Phase 8 — Admin web dashboard

- [x] Secure Supabase auth (`@supabase/ssr`), server-side admin verification via `am_i_admin()` in middleware + `requireAdmin()` on every admin page. Non-admins are signed out / redirected to `/login`.
- [x] Overview stats (`admin_stats()`), user search/activate/deactivate with audit log (`admin_set_user_active`).
- [x] Requests/connections/sessions review, ratings moderation view (read-only — no flag/hide RPC exists), audit log (`admin_list_audit`).
- [x] Service-role key NOT used by browser or required by admin app.
- [x] Secure bootstrap procedure documented (`apps/admin/ADMIN_BOOTSTRAP.md`).
- [ ] Live verification against hosted Supabase (blocked: anon key + admin account not yet set up).
- [~] Known type drift (not a blocker): `packages/shared` `AdminStats` and `AdminSessionRow` do **not** match the actual RPC payloads (`admin_stats()` returns `onboarded_users`, `reviews_count`, `requests_today`, …; `admin_list_sessions()` returns confirmation timestamps, not booleans). The admin app defines RPC-exact local types in `src/lib/admin.ts` and reuses shared types only where they match. Fix the shared types (or the RPCs) before treating them as the contract.

## Phase 9 — QA and hardening

- [x] Shared Zod unit tests pass (12/12).
- [x] Mobile Jest/RNTL tests pass (22/22).
- [x] Admin unit tests pass (5/5). Note: these are `node --test` unit tests, **not** Playwright — earlier docs wrongly claimed Playwright; there is no Playwright setup in this repo.
- [x] TypeScript typecheck + lint pass (mobile & admin).
- [x] Android JS bundle builds (`react-native bundle`).
- [ ] Android debug build succeeds; APK generated — **blocked: no Android SDK/Java on this VM** (`java` not found, no `$ANDROID_HOME`). Needs a machine with the Android SDK.
- [x] Secret scan clean; git status reviewed (branch `fix/complete-app-2026-12-08`, not pushed).
- [ ] RLS tests executed against a hosted/disposable DB (blocked until DB available).

## Phase 10 — Delivery

- [x] Final feature checklist with tested/not-tested status (this file).
- [x] Exact run/build/test/APK commands (README.md / SETUP.md).
- [x] Remaining manual steps and owner approvals listed (Blockers below).
- [ ] Push branch + owner review + live testing on a real device.

## Blockers / owner actions required

1. **Provide `.env` values** (create root `.env` from `.env.example`, and `apps/admin/.env.local` from `apps/admin/.env.example`): `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`), `GOOGLE_WEB_CLIENT_ID`, `ANDROID_GOOGLE_CLIENT_ID`, rotated `GEMINI_API_KEY`. No `.env` exists in this repo yet, so no live Supabase call has been tested.
2. **Rotate the compromised Gemini key first** (Google AI Studio → delete old key, create new one; never reuse the old one), then `supabase secrets set GEMINI_API_KEY=<new-key> --project-ref vvfemucrcnixcuflmubo`.
3. **Supabase CLI login + link** (`supabase login`, `supabase link --project-ref vvfemucrcnixcuflmubo`) for read-only introspection and generated types. No hosted mutation will be run without explicit approval.
4. **Hosted migration deploy approval** after reviewing the dry-run (`supabase db push --linked --dry-run`, then `db push` only after approval).
5. **Edge Function deploy approval** (`supabase functions deploy recommend-matches --project-ref vvfemucrcnixcuflmubo`) + secret (step 2).
6. **Google OAuth Android client**: package name `com.skillswap.mobile`, SHA-1 of debug keystore (and release keystore later), plus Supabase Auth redirect URLs. Full steps: `apps/mobile/GOOGLE_SIGNIN_SETUP.md`.
7. **Initial admin bootstrap**: insert one row in `admin_users` for the owner's auth user id (SQL documented in `apps/admin/ADMIN_BOOTSTRAP.md` and SETUP.md §6).
8. **Android build machine**: run `npx react-native run-android` / `npm run android:apk` on a machine with Java 17 + Android SDK; this VM has neither.
