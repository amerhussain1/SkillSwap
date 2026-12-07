# SkillSwap — Database Schema

Postgres (Supabase). All tables live in schema `public` (except Supabase-managed
`auth`/`storage`). UUID primary keys (`gen_random_uuid()`), `timestamptz`
timestamps. Migrations in `supabase/migrations/` are the source of truth.

## Extensions

- `pgcrypto` (UUIDs, `gen_random_uuid`)
- `citext` (case-insensitive usernames, skill names, slugs)

## Enums

| Enum | Values |
| --- | --- |
| `skill_type` | `teach`, `learn` |
| `proficiency_level` | `beginner`, `intermediate`, `advanced`, `expert` |
| `learning_mode` | `online`, `in_person`, `either` |
| `connection_status` | `pending`, `accepted`, `rejected`, `cancelled` |
| `session_status` | `in_progress`, `completed` |
| `notification_type` | `connection_request_received`, `connection_request_accepted`, `connection_request_rejected`, `connection_request_cancelled`, `completion_confirmed`, `rating_available`, `review_received` |

## Tables

### `profiles`
One row per `auth.users` id (created by trigger on signup).

| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | `references auth.users(id) on delete cascade` |
| `username` | citext unique | nullable until onboarding; format `^[a-z0-9_]{3,30}$` |
| `display_name` | text | ≤ 60 chars |
| `bio` | text | ≤ 500 chars |
| `avatar_url` | text | optional |
| `phone_e164` | text | **private**, E.164 `^\+[1-9][0-9]{7,14}$` |
| `preferred_language` | text | e.g. `English`, `Urdu` |
| `learning_mode` | learning_mode | default `either` |
| `onboarded` | boolean | default `false`; set true only when required data present |
| `is_active` | boolean | default `true`; **admin-controlled** |
| `created_at` / `updated_at` | timestamptz | |

Indexes: unique `username`, `is_active`. `is_active` is **not** client-updatable
(column privilege + trigger). Admin authority is **never** stored here.

### `skills`
Shared catalogue.

| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `name` | citext unique | trimmed, 2–60 chars |
| `slug` | citext unique | generated lowercase hyphen form |
| `category` | text | default `General`, ≤ 40 chars |
| `created_by` | uuid | `references auth.users` nullable |
| `created_at` | timestamptz | |

Authenticated users may read all and insert new skills (deduped by unique name).

### `user_skills`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid | → `profiles(id)` on delete cascade |
| `skill_id` | uuid | → `skills(id)` on delete restrict |
| `skill_type` | skill_type | teach / learn |
| `proficiency_level` | proficiency_level | default `intermediate` |
| `description` | text | ≤ 300 |
| `created_at` / `updated_at` | timestamptz | |

Unique `(user_id, skill_id, skill_type)`. Index on `skill_id`, `(user_id, skill_type)`.
Readable by authenticated users (non-sensitive); writable only by owner.

### `connection_requests`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `requester_id` / `recipient_id` | uuid | → profiles, cascade |
| `status` | connection_status | default `pending` |
| `message` | text | ≤ 300, optional (not chat) |
| `created_at` / `updated_at` / `responded_at` | timestamptz | |

Constraints: `requester_id <> recipient_id`; unique partial index on
`(least(a,b), greatest(a,b)) where status='pending'` (blocks reverse-direction
duplicates). Accepted relationship stored in `connections`.

Transitions (enforced by trigger): `pending→accepted|rejected` **only by
recipient**; `pending→cancelled` **only by requester**. No other transitions.

### `connections`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `request_id` | uuid unique | → connection_requests |
| `user_a_id` / `user_b_id` | uuid | canonical `least/greatest`; unique pair |
| `created_at` | timestamptz | |

Created only by the acceptance trigger. Readable only by participants.

### `learning_sessions`
Represents the exchange from an accepted connection. **No scheduling fields.**

| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `connection_id` | uuid unique | → connections |
| `requester_id` / `recipient_id` | uuid | participants |
| `requester_confirmed_at` / `recipient_confirmed_at` | timestamptz | independent |
| `status` | session_status | `in_progress` → `completed` |
| `created_at` / `updated_at` | timestamptz | |

Created by acceptance trigger. Participants read only; confirmation via RPC only.
Status becomes `completed` iff both timestamps are set.

### `reviews`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `session_id` | uuid | → learning_sessions cascade |
| `reviewer_id` / `reviewee_id` | uuid | → profiles cascade |
| `rating` | smallint | 1–5 |
| `comment` | text | ≤ 1000, optional |
| `created_at` | timestamptz | |

Unique `(session_id, reviewer_id)`; `reviewer_id <> reviewee_id`. Inserted only via
`submit_review` RPC (validates participant + mutual completion). Readable by the two
participants; public sees only aggregates via `profile_ratings`.

### `notifications`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid | → profiles cascade |
| `type` | notification_type | |
| `title` / `body` | text | safe, no phone/email |
| `data` | jsonb | ids only (session_id, connection_id, request_id) |
| `read_at` | timestamptz | null = unread |
| `created_at` | timestamptz | |

Readable/mark-read by owner only; inserted by security-definer triggers. Published
to Realtime.

### `admin_users`
| column | type | notes |
| --- | --- | --- |
| `user_id` | uuid PK | → auth.users cascade |
| `note` | text | |
| `created_at` | timestamptz | |

Protected allowlist (authority). Readable only by the admin themselves (via
`is_admin`), writable only by owner/service role (no client policy). Bootstrap SQL
in SETUP.md.

### `admin_audit_logs`
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `actor_id` | uuid | → profiles on delete set null |
| `action` | text | e.g. `user.deactivate` |
| `target_type` / `target_id` | text / uuid | |
| `metadata` | jsonb | minimal, no secrets |
| `created_at` | timestamptz | |

Readable by admins via RPC; written by admin RPCs only.

### `match_cache`
Per-user cached recommendation payload. `user_id` PK, `payload jsonb`, `source`,
`generated_at`, `expires_at`. RLS: owner only.

### `ai_requests`
Rate-limiting/usage log: `id`, `user_id`, `created_at`. RLS: insert/select own.

## Views (safe projections)

### `public_profiles`
`security_invoker = false` (runs as owner, bypasses base RLS intentionally) exposing
only: `id, username, display_name, bio, avatar_url, preferred_language,
learning_mode, created_at` for `is_active AND onboarded` rows. `phone_e164` is
**never** included. Granted to `authenticated` (and `anon` read-only is disabled;
app requires auth).

### `profile_ratings`
Aggregates `reviews` grouped by `reviewee_id`: `rating_count`, `average_rating`
(rounded 2dp), `last_review_at`. Granted to `authenticated`.

## Security-definer functions (RPC)

| Function | Purpose |
| --- | --- |
| `am_i_admin()` | returns boolean for current JWT |
| `is_admin(uuid)` | internal helper, checks `admin_users` |
| `get_connection_contact(connection_id)` | returns other participant's display name + phone **only** if caller is participant of an existing accepted connection |
| `confirm_session_completion(session_id)` | sets caller's confirmation; flips to `completed` when both set; emits notifications |
| `submit_review(session_id, rating, comment)` | validates participant + mutual completion + one-per-session; inserts review + notification |
| `mark_notification_read(notification_id)` | marks own notification read |
| `mark_all_notifications_read()` | convenience |
| `admin_stats()` | totals: users, active, skills, pending, connections, completed, avg rating |
| `admin_list_users(search, limit, offset)` | safe user list (no phone) |
| `admin_set_user_active(user_id, active)` | deactivate/activate + audit |
| `admin_list_requests(status, limit, offset)` | safe request list |
| `admin_list_sessions(limit, offset)` | safe session list |
| `admin_list_reviews(limit, offset)` | review moderation list |
| `admin_list_audit(limit, offset)` | audit log |

All admin functions call `is_admin(auth.uid())` and raise if false. Mutations write
`admin_audit_logs`. All definer functions set `search_path = public` and use
`auth.uid()` from the verified JWT.

## Triggers

| Trigger | Behavior |
| --- | --- |
| `on_auth_user_created` | inserts minimal `profiles` row |
| `set_updated_at` | timestamps on profiles/user_skills/requests/sessions |
| `skills_set_slug` | derives normalized slug |
| `profiles_guard` | blocks `is_active` changes unless admin; blocks setting `onboarded=true` without required fields + ≥1 teach + ≥1 learn skill |
| `connection_requests_validate` | enforces status transitions and actor role; sets `responded_at` |
| `connection_requests_notify` | notifies recipient (new) / requester (accept/reject) / recipient (cancel) |
| `connection_requests_after_accept` | creates `connections` + `learning_sessions`, notifies both |
| `learning_sessions_status` | keeps `status` consistent with confirmations |
| `notifications_publication` | adds `notifications` to Realtime publication |

## RLS summary

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| profiles | own row | trigger only | own row, safe columns | none |
| skills | authenticated | authenticated | none | none |
| user_skills | authenticated | own | own | own |
| connection_requests | participant | requester=self | participant (trigger-validated) | none |
| connections | participant | trigger only | none | none |
| learning_sessions | participant | trigger only | RPC only | none |
| reviews | participants | RPC only | none | none |
| notifications | own | trigger only | own `read_at` | none |
| admin_users | own / admin | none | none | none |
| admin_audit_logs | RPC only | none | none | none |
| match_cache | own | own | own | own |
| ai_requests | own | own | none | none |

`anon` has no access to private tables. Storage bucket `avatars`: public read,
authenticated write limited to files under their own `auth.uid()` prefix
(upload UI is a documented follow-up; `avatar_url` is supported).
