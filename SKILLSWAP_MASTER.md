# SkillSwap --- Master Build Instructions for OpenCode

> **Purpose:** Build a complete, testable SkillSwap application from
> this specification. Treat this file as the product requirements
> document and execution plan. Do not stop after scaffolding or produce
> only a prototype.

## 1. Operating instructions for the coding agent

You are the lead mobile, web, backend, database, security, QA, and
DevOps engineer for SkillSwap.

1.  First inspect the repository, installed tools, Node/Bun versions,
    Android SDK, Java, Git status, and existing project files. Do not
    overwrite an existing project or delete user data.
2.  Read this entire file and `.env` if present. Never print secret
    values in terminal output, logs, summaries, screenshots, or source
    files.
3.  Create and maintain `IMPLEMENTATION_PLAN.md`, `ARCHITECTURE.md`,
    `DATABASE_SCHEMA.md`, `SECURITY.md`, `SETUP.md`, and `TESTING.md`.
4.  Work in small, verifiable phases. After each phase, run relevant
    checks, fix failures, and update the implementation checklist.
5.  Do not claim a feature works unless it has been implemented and
    tested. Do not leave fake buttons, placeholder screens, mock
    production data, TODO-only core functionality, or hardcoded success
    responses.
6.  If credentials, permissions, an account setting, an OAuth redirect
    URI, a Supabase CLI login, a database password, or an external
    dashboard action is missing, complete all work possible and ask for
    only the specific missing action. Do not fabricate credentials.
7.  Before any action that changes the hosted Supabase project (database
    migration push, function deployment, Auth/config changes, storage
    bucket changes, or secrets changes), show the exact command, target
    project, impact, and rollback/backup consideration, then wait for
    explicit approval. Never bypass this by using `--yes` automatically.
    Local development and read-only inspection can proceed.
8.  Never delete, reset, truncate, or overwrite remote data. Never run a
    remote reset. Inspect existing remote schema first and preserve any
    existing data/configuration.
9.  Use migrations as the source of truth for database changes. Do not
    manually create tables in the dashboard as a substitute for
    migrations.
10. Keep dependencies current and compatible, use stable releases, and
    document versions. Avoid unnecessary dependencies.
11. At completion, provide exact run/build/test commands, changed-file
    summary, known limitations, and the precise remaining manual steps
    (if any).

## 2. Product definition

**Product name:** SkillSwap\
**Purpose:** Help people find suitable partners to teach skills they
know and learn skills they want to acquire. AI assists discovery and
ranking. Users connect and arrange communication outside the app.

### Final approved scope

-   User registration and sign-in using Google and email/password.
-   User profile with personal introduction, skills to teach, skills to
    learn, proficiency/experience level, preferred learning
    mode/language, and WhatsApp/phone contact.
-   AI-assisted matching and personalized recommendations. Rank suitable
    users and explain why a match is relevant.
-   Users can send connection requests to other users.
-   Request recipients can accept or reject.
-   Contact details and WhatsApp action remain hidden until a connection
    is accepted.
-   After a connection, the participants communicate and arrange the
    learning session themselves through WhatsApp or phone.
-   Each participant independently confirms that the learning session is
    complete.
-   Rating/review becomes available only after BOTH participants confirm
    completion.
-   User dashboard.
-   Separate web-based admin dashboard.
-   Basic in-app notifications for important app events (request
    received, accepted/rejected, completion confirmation, rating
    availability), if practical with Supabase Realtime. Notifications
    are not chat.

### Explicitly out of scope --- do not implement

-   In-app chat or messaging.
-   Video calls, voice calls, Jitsi, live classes, or meeting rooms.
-   Session scheduling/calendar booking.
-   Countdown timers or session tracking.
-   Paid courses, payments, subscriptions, wallets, or monetization.
-   Course marketplace or content hosting.
-   WhatsApp Business API. Use a normal `wa.me` deep link after
    authorization only.

Do not add excluded features even if they appear in old notes, earlier
prototypes, or speculative suggestions.

## 3. Technical architecture

Build a maintainable monorepo with two user-facing applications:

-   `apps/mobile`: React Native CLI + TypeScript Android application
    (primary delivery target). Keep architecture compatible with adding
    iOS later, but do not claim iOS has been tested unless it is.
-   `apps/admin`: Next.js + TypeScript responsive web admin dashboard.
-   `supabase/`: Supabase config, SQL migrations, Edge Functions, seed
    data for local development, and tests.
-   `packages/shared/`: shared TypeScript types, schemas, constants, and
    validation where practical.

Recommended stack: - React Native CLI, TypeScript, React Navigation,
NativeWind only if compatible with the selected RN version. - Supabase
Auth, PostgreSQL, Row Level Security, Storage, Realtime, and Edge
Functions. - Google Gemini API called ONLY from a Supabase Edge
Function. - Zod for runtime validation. - React Hook Form for forms
where useful. - TanStack Query or a well-structured alternative for
server state. - Zustand or Context for small client state; avoid
unnecessary global state. - Next.js for the separate admin dashboard. -
Jest/React Native Testing Library for mobile unit/component tests;
Playwright for admin browser tests; Supabase local tests or SQL-level
checks for backend/RLS.

Choose compatible package versions after inspecting the environment. Do
not blindly install the newest major versions if they break React Native
compatibility.

## 4. Existing project configuration

The user's existing Supabase project is:

-   Project URL: `https://vvfemucrcnixcuflmubo.supabase.co`
-   Project ref: `vvfemucrcnixcuflmubo`
-   Supabase public/anon key and Google Web Client ID were supplied
    separately by the project owner. Use `.env` / `.env.local` as
    described below. Do not copy secrets into source code.
-   Google Web Client ID was supplied and can be placed in the local
    environment file as a public client ID. Do not place Google client
    secrets in the mobile app.
-   Google Sign-In provider has reportedly already been enabled in
    Supabase. Verify configuration rather than assuming it is correct.

**Do not embed any API key or secret from chat history in source code.**
The previously shared Gemini key must be considered compromised: the
owner should revoke it and create a replacement. Use only the newly
rotated key.

## 5. Environment and secrets policy

Create `.env.example` with variable names and safe non-secret defaults.
Create `.env` locally only if it does not already exist; if it exists,
preserve it and ask before changing conflicting values. Add `.env`,
`.env.*` (except `.env.example`), service-account files, keystores, and
secret files to `.gitignore`.

Use separate environment variables for mobile-public configuration,
admin-public configuration, and server-only secrets. Suggested names:

### Mobile app public configuration

-   `EXPO_PUBLIC_` prefix is NOT required; this is React Native CLI, not
    Expo.
-   `SUPABASE_URL`
-   `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`, matching the key
    type supplied)
-   `GOOGLE_WEB_CLIENT_ID`
-   `ANDROID_GOOGLE_CLIENT_ID` (to be filled if the Android OAuth client
    is required)
-   `APP_ENV`

Only values safe to ship in a client bundle may be exposed to the mobile
app. Supabase anon/publishable key is designed for client use only when
RLS is correctly enforced.

### Admin web public configuration

-   `NEXT_PUBLIC_SUPABASE_URL`
-   `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Server-side / Supabase Edge Function secrets --- NEVER bundle in mobile or browser

-   `GEMINI_API_KEY` (newly rotated key only)
-   `GOOGLE_WEB_CLIENT_SECRET` (only if a server-side OAuth flow
    actually requires it; Supabase-managed Google OAuth may use
    dashboard configuration instead)
-   Any service-role key, Supabase access token, database password, or
    other privileged credential required for CLI/deployment. Keep these
    in secure local environment/CLI secret storage and never expose them
    to app code.

Create `.env.example` containing placeholders, not secret values. If
`.env` is created, set restrictive local file permissions where
supported. Never echo values. Add a pre-commit or documented secret scan
if practical. Check Git history/status before committing.

For Edge Functions, use Supabase's supported secrets mechanism (for
example `supabase secrets set GEMINI_API_KEY=...`) after owner approval.
Do not assume a local `.env` file automatically becomes a deployed Edge
Function secret.

## 6. Supabase project setup and safe automation

Use Supabase CLI. Check `supabase --version`, authenticate with
`supabase login` if needed, initialize `supabase/` if absent, and link
to project ref `vvfemucrcnixcuflmubo`.

Before changing the hosted project: 1. Inspect current Auth provider
settings and existing database objects without exposing secrets. 2.
Determine whether the project already contains tables, policies,
buckets, functions, or data. 3. If remote schema already exists, use a
safe schema pull/introspection workflow and reconcile it into
migrations. Do not assume this is an empty project. 4. Create
migrations and test them against a disposable hosted database (the
project does not use a Docker/local stack). 5. Run a remote migration
dry-run and show the owner the exact changes. 6. Wait for explicit approval before applying migrations
to the hosted project. 7. Deploy Edge Functions and set server secrets
only after explicit approval. 8. Generate TypeScript database types from
the resulting schema and use them in the app.

Use documented Supabase CLI workflows. Typical commands (adapt to
installed CLI version): - `supabase login` -
`supabase link --project-ref vvfemucrcnixcuflmubo` - `supabase db pull`
when needed to capture pre-existing remote schema - connect directly to
the hosted Postgres via the connection string (`psql`) when raw SQL is
needed - `supabase db push --dry-run --remote` to preview hosted
migrations - `supabase db push --remote` only after owner approval -
`supabase functions deploy <function-name>` only after owner approval -
`supabase gen types typescript --linked` or the supported equivalent

Do not run the Docker-based local stack (`supabase start`,
`supabase db reset`, `supabase test db`); this project communicates with
the hosted database directly. Never automatically pass `--yes` to a
hosted mutation.

## 7. Database design requirements

Design normalized PostgreSQL tables with UUID primary keys, timestamps,
foreign keys, indexes, constraints, and appropriate delete behavior. Use
migrations. Finalize exact schema in `DATABASE_SCHEMA.md` before
applying remotely.

At minimum evaluate and implement these entities:

### `profiles`

-   `id` UUID referencing `auth.users.id` (one profile per auth user).
-   `display_name`, `username` (unique, case-insensitive), `avatar_url`,
    `bio`.
-   `phone_number` / WhatsApp number stored privately.
-   `learning_mode` or communication preference if needed.
-   `preferred_language`, `is_active`, timestamps.
-   Do not store admin authority in a user-editable field.

### `skills`

-   Reusable normalized skill catalogue: `id`, `name`, normalized unique
    slug/name, category, timestamps.
-   Provide search and prevent duplicate skills through normalized
    uniqueness.

### `user_skills`

-   `id`, `user_id`, `skill_id`, `skill_type` (`teach` or `learn`),
    `proficiency_level` where relevant, optional description/experience,
    timestamps.
-   Unique constraint to prevent duplicate same user/skill/type records.
-   Validate proficiency values.

### `connection_requests`

-   `id`, `requester_id`, `recipient_id`, `status` (`pending`,
    `accepted`, `rejected`, `cancelled`), optional message only if
    needed (not chat), timestamps and response timestamp.
-   Prevent self-requests.
-   Prevent duplicate active pending requests for the same pair,
    including reverse-direction conflict if product rules require it.
-   Store accepted relationship clearly and safely.
-   Do not expose private phone data through this table.

### `sessions` (or `learning_sessions`)

-   Represents a learning exchange created from an accepted connection;
    it is NOT a scheduling feature.
-   `id`, `connection_id`, participants, `requester_confirmed_at`,
    `recipient_confirmed_at`, `status` (`in_progress`, `completed`),
    timestamps.
-   No scheduled date/time, countdown, meeting URL, or chat fields.
-   Ensure only the two participants can confirm their own completion.
-   Completion is true only after both confirmations.

### `reviews`

-   `id`, `session_id`, `reviewer_id`, `reviewee_id`, `rating` (1--5),
    optional review text, timestamps.
-   Unique constraint on `(session_id, reviewer_id)`.
-   Only participants may review each other and only after both
    completion confirmations.
-   Prevent self-review.

### `notifications`

-   `id`, `user_id`, `type`, safe payload/reference, `read_at`,
    `created_at`.
-   Do not include phone numbers or sensitive profile details in
    notification payloads.

### `admin_audit_logs` (or equivalent)

-   Record sensitive admin actions with actor, action, target,
    timestamp, and minimal metadata.
-   Do not store credentials or secrets.

Additional tables may be added only when justified (e.g. skill
categories, user reports, moderation actions). Document every table and
relationship.

## 8. Security and authorization --- mandatory

Use Row Level Security on every exposed table and private storage
bucket. Deny by default and grant only necessary actions.

-   Users may read/update only permitted profile fields.
-   Users must never be able to change their own admin role or
    privilege.
-   Public profile queries must return a safe projection that excludes
    phone number and private contact data.
-   Phone/WhatsApp details must be fetched only through a trusted
    server-side function or narrowly scoped database function that
    verifies the authenticated caller and an accepted connection. Do not
    rely on client-side hiding.
-   A pending, rejected, cancelled, or nonexistent connection must never
    reveal contact details.
-   Only the request recipient may accept/reject a pending request.
-   Only the requester may cancel their pending request.
-   Block self-connection and duplicate pending requests.
-   Only the two connected participants may access the relevant session
    record.
-   Each participant may update only their own completion confirmation.
-   Reviews must be blocked until both confirmations exist.
-   Users may submit at most one review per eligible session.
-   Admin operations must use a secure server-side authorization check
    and a protected admin role/allowlist. Do not use a client-editable
    `profiles.is_admin` field as the authority.
-   Never expose Supabase service-role key to mobile/browser.
-   Validate all Edge Function inputs, authenticate callers, authorize
    every operation, rate-limit sensitive AI endpoints, and return
    minimal error messages.
-   Prevent IDOR by checking ownership/participant membership on every
    resource request.
-   Add tests proving that unauthorized users cannot read contact
    information, change another user's request/session, or grant
    themselves admin.

Prefer database constraints, RLS, and trusted functions for critical
invariants. UI checks are supplementary only.

## 9. Authentication and onboarding

Implement: - Email/password sign-up, sign-in, sign-out, password reset,
and session persistence. - Google Sign-In integrated with Supabase Auth
using the correct native OAuth flow and PKCE/deep-link handling where
appropriate. - Handle cancellation, invalid credentials, expired
sessions, and network errors gracefully. - Verify Supabase redirect URL
configuration and Android app scheme/package configuration. - Do not
assume a Google Web Client ID alone completes Android OAuth setup.
Verify Android OAuth client, package name, SHA-1 fingerprints, consent
screen/test users if applicable, and Supabase redirect configuration. -
First-login onboarding to create a profile and choose skills to
teach/learn. - Block access to authenticated screens until required
onboarding fields are complete, while allowing users to resume
onboarding. - Add account deletion flow only if it can be implemented
safely with clear confirmation and data-retention rules; otherwise
document it as a follow-up, not a fake button.

## 10. User-facing mobile screens

Build polished, responsive, accessible screens with loading, empty,
error, and success states:

1.  Splash / session restoration.
2.  Welcome / authentication choice.
3.  Email sign-up and sign-in.
4.  Google sign-in.
5.  Password reset.
6.  Onboarding: display name, username, bio, languages, contact number,
    teach skills, learn skills.
7.  Home / recommended matches.
8.  Search and filters for skills, category, proficiency, language, and
    learning preference.
9.  Match detail / public profile (never show private phone before
    accepted connection).
10. Send connection request.
11. Incoming requests: accept/reject.
12. Sent requests: pending/cancelled status.
13. Connections list.
14. Authorized connection detail with WhatsApp action.
15. Learning exchange/session status and independent completion
    confirmations.
16. Rating/review form available only after mutual completion.
17. User dashboard: skills, recommendations, requests, connections,
    completed exchanges, ratings.
18. Edit profile and manage skills.
19. Notifications list.
20. Settings, privacy, sign-out.

Navigation should be intuitive, with bottom tabs for core areas. Avoid
unnecessary screens and duplicated flows.

### WhatsApp behavior

-   Normalize phone numbers to international E.164 format (store country
    code; do not assume all users are in Pakistan).
-   Create `https://wa.me/<digits>` links only after server-side
    authorization verifies accepted connection.
-   Open WhatsApp externally using supported linking APIs.
-   If WhatsApp is unavailable, show a clear fallback to copy the
    authorized number.
-   Never place phone number in public match/search API responses, logs,
    analytics, or notification payloads.
-   Do not create chat UI or send WhatsApp messages automatically.

## 11. AI matching with Gemini

Implement Gemini only through a Supabase Edge Function such as
`recommend-matches`.

The mobile client sends a minimal, validated request. The Edge
Function: 1. Authenticates the caller. 2. Loads the caller's teach/learn
skills and eligible candidate profiles from the database. 3. Excludes
self, inactive users, blocked/reported users if such controls are
implemented, and users who cannot be recommended under product rules. 4.
Uses deterministic skill-overlap filtering before AI to reduce cost and
avoid irrelevant candidate sets. 5. Sends only necessary, non-sensitive
profile/skill information to Gemini. Never send phone numbers, email
addresses, auth IDs, or other unnecessary personal data. 6. Requests
structured JSON output with candidate IDs from the supplied candidate
set only, a relevance score, concise reason, and matched skill
relationship. 7. Validates model output with a strict schema; reject
unknown IDs, malformed scores, duplicates, unsafe text, or missing
fields. 8. Re-checks candidate eligibility server-side before returning.
9. Uses deterministic fallback ranking if Gemini is unavailable,
rate-limited, returns invalid JSON, or exceeds quota. 10. Returns only
safe public profile data plus validated recommendation explanations.

Matching logic should consider: - Complementarity: A teaches a skill B
wants to learn and/or B teaches a skill A wants to learn. - Skill
name/alias similarity and category. - Skill proficiency/experience when
available. - Language and learning preferences where supplied. -
Completeness and freshness of profiles. - Fairness: avoid repeatedly
recommending only the same top users; rotate or diversify results where
practical.

Do not let Gemini invent candidates, alter user permissions, determine
authorization, or access private contact data. AI ranking is a
recommendation, not a security decision. Store model name/configuration
in server environment and document free-tier limits/quotas; never
promise unlimited free usage.

Add rate limiting, sensible caching, pagination, timeout handling, token
minimization, and usage/error logging without personal secrets. Do not
log prompts containing unnecessary personal data.

## 12. Separate web admin dashboard

Build `apps/admin` as a responsive Next.js application.

Admin capabilities: - Secure admin sign-in. - Overview statistics: total
users, active users, skills, pending requests, accepted connections,
completed exchanges, average ratings. - Search/filter users. - View safe
user/profile information. - Activate/deactivate users with confirmation
and audit log. - Review reported content/users only if a
report/moderation feature is implemented. - View connection/request
status and aggregate platform activity without exposing private contact
data by default. - Review ratings for moderation. - Admin audit log. -
Pagination, loading/error/empty states, accessible forms and tables.

Security: - Admin route protection must be backed by server-side
verification. - Admin role must be assigned through a controlled
process, such as a server-side allowlist or protected database role
table, never self-service UI. - Never ship service-role credentials to
the browser. - Do not provide an unsafe "make me admin" setup button. -
Document the secure initial admin bootstrap procedure. If an owner
action is required, stop and ask for it rather than weakening security.

## 13. UI/UX and quality bar

Use a cohesive modern professional visual system: - Light and dark
themes, respecting system preference. - Consistent typography, spacing,
colors, radii, icons, and component variants. - Clear hierarchy and
generous spacing. - Polished onboarding and profile cards. - Accessible
contrast and touch targets. - Keyboard handling and safe-area support. -
Responsive layouts for common Android sizes and web breakpoints. -
Skeleton/loading states, empty states, retry states, and clear
validation. - No lorem ipsum or fake production users. - Use realistic
local seed data only in local development/testing, never in
production. - Do not use a design copied pixel-for-pixel from another
product.

## 14. Testing and acceptance criteria

Create automated tests for critical business rules and security.

### Authentication

-   Email sign-up/sign-in/reset works.
-   Google OAuth completes on a configured Android device/emulator.
-   Session restoration and sign-out work.
-   Expired/invalid session is handled.

### Profiles and skills

-   User can create/edit profile and teach/learn skills.
-   Duplicate skill assignments are prevented.
-   Public profile data excludes private contact details.

### Connections

-   User A can send request to User B.
-   B can accept or reject.
-   Only B can accept/reject.
-   A can cancel own pending request.
-   Self-request and duplicate active request are rejected.
-   Contact details remain inaccessible before acceptance.
-   Contact details become accessible only to the two participants after
    acceptance.

### Completion and ratings

-   Either participant can confirm their own completion.
-   One confirmation alone does not unlock rating.
-   Both confirmations unlock rating.
-   Non-participant cannot confirm or review.
-   Each participant can review only once per session.
-   Self-review is impossible.

### AI

-   Relevant candidates are ranked.
-   Gemini invalid/unavailable response triggers deterministic fallback.
-   Candidate IDs are constrained to server-supplied candidates.
-   No private contact details are sent to Gemini.
-   Rate limiting and input validation work.

### Admin

-   Non-admin cannot access admin APIs or pages.
-   User cannot grant themselves admin.
-   Admin actions are audited.
-   Deactivation is enforced in app/API access where appropriate.

### Delivery

-   TypeScript typecheck passes.
-   Lint passes.
-   Unit/component tests pass.
-   Admin Playwright tests pass for important flows.
-   Android debug build succeeds.
-   Release build configuration is documented; do not sign/release with
    an invented keystore.
-   No secrets in Git-tracked files or build artifacts.
-   README/SETUP explains exact local setup and deployment.

Do not mark the app "complete" if critical security tests or the Android
build fail. Report blockers accurately.

## 15. Execution phases

Execute in this order:

### Phase 0 --- Discovery and plan

-   Inspect repository/environment.
-   Confirm project folder and whether it is empty.
-   Check Node, package manager, Java, Android SDK, Git, Supabase CLI.
-   Create implementation plan and architecture documents.
-   Identify missing credentials and external setup items.

### Phase 1 --- Monorepo foundation

-   Create mobile app and admin web app.
-   Set TypeScript, lint, formatting, shared config, environment
    loading, Git ignore.
-   Create navigation, design tokens, reusable UI components.

### Phase 2 --- Supabase foundation

-   Inspect linked remote project safely.
-   Create/reconcile migrations and schema documentation.
-   Add constraints, indexes, RLS, storage policies, and test fixtures.
-   Test locally before requesting remote deployment approval.

### Phase 3 --- Authentication and profile

-   Implement email and Google auth.
-   Implement onboarding and profile/skills CRUD.
-   Verify redirect and Android OAuth settings.

### Phase 4 --- Matching

-   Implement deterministic matching baseline.
-   Implement Gemini Edge Function and validated ranking.
-   Add caching, pagination, fallback, and rate limiting.

### Phase 5 --- Connections and contact privacy

-   Implement request lifecycle.
-   Implement accepted-connection-only contact retrieval and WhatsApp
    deep links.
-   Add authorization/RLS tests.

### Phase 6 --- Learning completion and ratings

-   Implement session record after connection acceptance (no
    scheduling).
-   Implement independent confirmations and mutual-completion gate.
-   Implement reviews and rating aggregates.

### Phase 7 --- User dashboard and notifications

-   Implement dashboard, notifications, settings, profile editing,
    search/filters.

### Phase 8 --- Admin web dashboard

-   Implement secure admin authorization, statistics, user management,
    moderation views, audit logs.

### Phase 9 --- End-to-end QA and hardening

-   Run all tests and builds.
-   Fix issues, verify Android flows, verify RLS with multiple test
    users.
-   Run secret scan and inspect Git diff.
-   Document manual account/dashboard settings.

### Phase 10 --- Delivery

-   Provide exact commands to install, run Android, run admin web, run
    tests, build APK.
-   Provide a feature checklist with tested/not-tested status.
-   Provide any remaining manual steps.
-   Do not claim production readiness without production configuration
    and security verification.

## 16. First task to execute

Start now with Phase 0. Do not immediately generate thousands of lines
of code.

First: 1. Inspect the current workspace and environment. 2. Confirm
whether this is a new or existing repository. 3. Check whether the
supplied Supabase project already contains schema/data and verify the
configured Google provider without printing credentials. 4. Create
`IMPLEMENTATION_PLAN.md` with checkboxes and phases. 5. Create
`.env.example` if missing; preserve existing `.env`. 6. Create
`.gitignore` protections for secrets. 7. Report missing credentials and
required owner approvals. 8. Then continue through the phases
autonomously wherever safe and possible.

**The owner wants a working application to test, not merely a proposal,
mockup, or starter template. Continue implementation until all work that
does not require owner action is complete.**
