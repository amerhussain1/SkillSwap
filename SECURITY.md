# SkillSwap — Security Model

## Principles

- **Server-side authority.** Every critical rule is enforced in Postgres (RLS,
  constraints, triggers, `security definer` RPCs) and/or the Edge Function. Client
  checks are UX only.
- **Deny by default.** Tables have RLS enabled with no policy unless explicitly
  listed. `anon` has no access to private data.
- **Least privilege.** The mobile app and admin dashboard use only the Supabase
  anon key + the signed-in user's JWT. The service-role key is never shipped to
  any client and is not required by the admin app.
- **Private-by-default contact data.** Phone/WhatsApp numbers live in
  `profiles.phone_e164`, are excluded from all public views/APIs, and are returned
  only by the `get_connection_contact` RPC after an accepted connection.
- **No self-service privilege.** Admin authority is an allowlist row in
  `admin_users`, not a user-editable profile field. There is no UI to grant admin.

## Threat model & mitigations

| Threat | Mitigation |
| --- | --- |
| User reads another user's phone before acceptance | `profiles` SELECT RLS = own row only; public views omit phone; contact only via RPC that verifies accepted connection + membership. |
| User self-approves/accepts/rejects a request | Request UPDATE trigger allows only recipient→accept/reject and requester→cancel while pending. |
| Duplicate/self/reverse requests | CHECK `requester<>recipient`; unique partial index on canonical pair for `pending`. |
| Session tampering (confirm for someone else) | No direct UPDATE policy; `confirm_session_completion` sets only `auth.uid()`'s timestamp. |
| Early/duplicate/self review | `submit_review` verifies participant, both confirmations, uniqueness, `reviewer<>reviewee`. |
| User grants themselves admin | Authority in `admin_users`; no client write policy; `is_active`/privilege changes blocked by trigger/column privileges. |
| Admin pages/APIs used by non-admins | Middleware verifies `auth.getUser()` + `am_i_admin()`; every admin RPC re-checks `is_admin(auth.uid())`. |
| Admin abuses data access | Admin RPCs return safe fields (no phone); mutations are audited in `admin_audit_logs`. |
| IDOR on sessions/connections/reviews | Participant checks in RLS and in every RPC; UUIDs are not sufficient authorization. |
| AI data leak / prompt injection | Edge Function sends only public, non-sensitive fields; never phone/email/auth ids. Output IDs constrained to server candidate set; strict Zod validation; eligibility re-check. |
| AI endpoint abuse / cost | JWT required, per-user rate limit, TTL cache, timeout, deterministic fallback, minimal tokens. |
| Service-role leakage | Not used client-side; not prefixed `NEXT_PUBLIC_`; documented in `.env.example` as local-only. |
| Secrets in git | `.env*` ignored (except example), keystores ignored, `scripts/secret-scan.mjs` checks for key patterns. |
| Deactivated user access | `is_active` checked in matching, request creation, contact, review, and admin/session flows; deactivation audited. (JWT remains valid but app gates on profile `is_active` and server checks.) |

## Contact reveal flow

1. `connection_requests.status = 'accepted'` triggers `connections` + `learning_sessions`.
2. Mobile calls `rpc('get_connection_contact', { p_connection_id })`.
3. RPC (security definer):
   - requires `auth.uid()` non-null,
   - verifies a `connections` row exists for that id,
   - verifies caller is `user_a_id` or `user_b_id`,
   - returns the **other** participant's `display_name` + `phone_e164`.
4. Client builds `https://wa.me/<digits>` only from that response. No phone is
   ever placed in search/recommendation payloads, notification rows, or logs.

## Admin bootstrap (secure)

1. Create the admin's account through the normal app sign-in (email or Google).
2. As project owner, run in the Supabase SQL editor (service-role context):
   ```sql
   insert into public.admin_users (user_id, note)
   select id, 'initial owner admin'
   from auth.users
   where email = 'OWNER_EMAIL_HERE'
   on conflict (user_id) do nothing;
   ```
3. Sign in to the admin dashboard with that account.
4. There is deliberately **no** "make me admin" button or endpoint.

Removing an admin: delete their `admin_users` row (owner/service role).

## Data retention / account deletion

Account deletion is **not** shipped as a button. The schema uses `on delete cascade`
from `auth.users` for profiles, skills assignments, requests, connections, sessions,
reviews, notifications, and cache. A safe deletion flow (user-facing confirmation +
Edge Function using the service role, or a `delete_my_account` definer RPC) is
documented as a follow-up to avoid untested destructive behavior. Do not add a fake
button.

## Secrets handling

| Secret | Where |
| --- | --- |
| `SUPABASE_ANON_KEY` / publishable key | `.env` (client-safe, RLS enforced) |
| `GOOGLE_WEB_CLIENT_ID` / `ANDROID_GOOGLE_CLIENT_ID` | `.env` (public client IDs) |
| `GEMINI_API_KEY` | **Supabase Edge Function secret only** (`supabase secrets set`) |
| `SUPABASE_SERVICE_ROLE_KEY` | local scripts only; never client bundles |
| Supabase access token / DB password | Supabase CLI local storage |

The previously shared Gemini key must be treated as compromised and revoked; only a
rotated key may be used. No key from chat history is embedded in the repo.

## Known limitations (report accurately)

- Google OAuth requires an Android OAuth client (package `com.skillswap.mobile`),
  SHA-1 fingerprint(s), and Supabase redirect configuration. If not configured,
  Google sign-in will fail while email/password continues to work.
- RLS tests require a live local/remote database; they are authored but their
  execution is recorded in TESTING.md with pass/blocked status.
- Account deletion and avatar upload UI are documented follow-ups, not implemented.
