-- SkillSwap core tables. Additive and idempotent; preserves any pre-existing data.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  phone_e164 text,
  preferred_language text,
  learning_mode public.learning_mode default 'either',
  onboarded boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null
    or (username = lower(username) and username ~ '^[a-z0-9_]{3,30}$')
  ),
  constraint profiles_display_name_len check (
    display_name is null or char_length(display_name) between 2 and 60
  ),
  constraint profiles_bio_len check (bio is null or char_length(bio) <= 500),
  constraint profiles_phone_e164 check (
    phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'
  ),
  constraint profiles_language_len check (
    preferred_language is null or char_length(preferred_language) between 2 and 40
  ),
  constraint profiles_username_unique unique (username)
);
create index if not exists profiles_is_active_idx on public.profiles (is_active);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  category text not null default 'General',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint skills_name_len check (char_length(trim(name)) between 2 and 60),
  constraint skills_category_len check (char_length(category) between 2 and 40),
  constraint skills_slug_unique unique (slug)
);
create unique index if not exists skills_name_lower_unique on public.skills (lower(name));
create index if not exists skills_category_idx on public.skills (category);

create table if not exists public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete restrict,
  skill_type public.skill_type not null,
  proficiency_level public.proficiency_level not null default 'intermediate',
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_skills_description_len check (
    description is null or char_length(description) <= 300
  ),
  constraint user_skills_unique unique (user_id, skill_id, skill_type)
);
create index if not exists user_skills_skill_idx on public.user_skills (skill_id);
create index if not exists user_skills_user_type_idx on public.user_skills (user_id, skill_type);

create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  status public.connection_status not null default 'pending',
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint connection_requests_no_self check (requester_id <> recipient_id),
  constraint connection_requests_message_len check (
    message is null or char_length(message) <= 300
  )
);
create unique index if not exists connection_requests_unique_pending_pair
  on public.connection_requests (
    least(requester_id, recipient_id),
    greatest(requester_id, recipient_id)
  )
  where status = 'pending';
create index if not exists connection_requests_requester_idx
  on public.connection_requests (requester_id, status);
create index if not exists connection_requests_recipient_idx
  on public.connection_requests (recipient_id, status);

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.connection_requests (id) on delete cascade,
  user_a_id uuid not null references public.profiles (id) on delete cascade,
  user_b_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint connections_no_self check (user_a_id <> user_b_id),
  constraint connections_canonical_order check (user_a_id < user_b_id),
  constraint connections_unique_pair unique (user_a_id, user_b_id)
);
create index if not exists connections_user_a_idx on public.connections (user_a_id);
create index if not exists connections_user_b_idx on public.connections (user_b_id);

create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null unique references public.connections (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  requester_confirmed_at timestamptz,
  recipient_confirmed_at timestamptz,
  status public.session_status not null default 'in_progress',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_sessions_no_self check (requester_id <> recipient_id),
  constraint learning_sessions_completed_requires_both check (
    status = 'in_progress'
    or (requester_confirmed_at is not null and recipient_confirmed_at is not null)
  )
);
create index if not exists learning_sessions_requester_idx on public.learning_sessions (requester_id);
create index if not exists learning_sessions_recipient_idx on public.learning_sessions (recipient_id);
create index if not exists learning_sessions_status_idx on public.learning_sessions (status);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.learning_sessions (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null,
  comment text,
  created_at timestamptz not null default now(),
  constraint reviews_rating_range check (rating between 1 and 5),
  constraint reviews_no_self check (reviewer_id <> reviewee_id),
  constraint reviews_comment_len check (comment is null or char_length(comment) <= 1000),
  constraint reviews_one_per_reviewer unique (session_id, reviewer_id)
);
create index if not exists reviews_reviewee_idx on public.reviews (reviewee_id);
create index if not exists reviews_session_idx on public.reviews (session_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_title_len check (char_length(title) between 1 and 120),
  constraint notifications_body_len check (char_length(body) between 1 and 400),
  constraint notifications_data_object check (jsonb_typeof(data) = 'object')
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id) where read_at is null;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_audit_action_len check (char_length(action) between 1 and 80),
  constraint admin_audit_metadata_object check (jsonb_typeof(metadata) = 'object')
);
create index if not exists admin_audit_created_idx on public.admin_audit_logs (created_at desc);
create index if not exists admin_audit_actor_idx on public.admin_audit_logs (actor_id);

create table if not exists public.match_cache (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  payload jsonb not null,
  source text not null default 'ai',
  generated_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ai_requests_user_created_idx
  on public.ai_requests (user_id, created_at desc);
