-- SkillSwap enums. Idempotent so a partially-initialized project can be reconciled.
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'skill_type' and n.nspname = 'public'
  ) then
    create type public.skill_type as enum ('teach', 'learn');
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'proficiency_level' and n.nspname = 'public'
  ) then
    create type public.proficiency_level as enum ('beginner', 'intermediate', 'advanced', 'expert');
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'learning_mode' and n.nspname = 'public'
  ) then
    create type public.learning_mode as enum ('online', 'in_person', 'either');
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'connection_status' and n.nspname = 'public'
  ) then
    create type public.connection_status as enum ('pending', 'accepted', 'rejected', 'cancelled');
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'session_status' and n.nspname = 'public'
  ) then
    create type public.session_status as enum ('in_progress', 'completed');
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'notification_type' and n.nspname = 'public'
  ) then
    create type public.notification_type as enum (
      'connection_request_received',
      'connection_request_accepted',
      'connection_request_rejected',
      'connection_request_cancelled',
      'completion_confirmed',
      'rating_available',
      'review_received'
    );
  end if;
end
$$;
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
-- Helper functions, triggers, and user-facing RPCs.

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users au where au.user_id = uid);
$$;

create or replace function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(auth.uid());
$$;

create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.tg_skills_normalize()
returns trigger
language plpgsql
as $$
declare
  base_slug text;
begin
  new.name := trim(new.name);
  new.category := trim(coalesce(new.category, 'General'));
  base_slug := lower(trim(both '-' from regexp_replace(trim(new.name), '[^a-zA-Z0-9]+', '-', 'g')));
  if base_slug is null or base_slug = '' then
    base_slug := 'skill';
  end if;
  if exists (
    select 1 from public.skills s
    where s.slug = base_slug and s.id <> new.id
  ) then
    base_slug := base_slug || '-' || substr(new.id::text, 1, 8);
  end if;
  new.slug := base_slug;
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display text;
begin
  display := coalesce(
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  );
  if display is not null then
    display := left(trim(display), 60);
    if char_length(display) < 2 then
      display := null;
    end if;
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, display)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.tg_profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_active is distinct from old.is_active then
    if not public.is_admin(auth.uid()) then
      raise exception 'not authorized to change account status';
    end if;
  end if;

  if new.onboarded and not old.onboarded then
    if new.username is null
      or new.display_name is null
      or new.phone_e164 is null
      or new.preferred_language is null
      or new.learning_mode is null then
      raise exception 'complete required onboarding fields';
    end if;
    if not exists (
      select 1 from public.user_skills
      where user_id = new.id and skill_type = 'teach'
    ) then
      raise exception 'add at least one skill to teach';
    end if;
    if not exists (
      select 1 from public.user_skills
      where user_id = new.id and skill_type = 'learn'
    ) then
      raise exception 'add at least one skill to learn';
    end if;
  end if;

  if new.username is not null then
    new.username := lower(new.username);
  end if;

  return new;
end;
$$;

create or replace function public.tg_connection_requests_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.requester_id <> old.requester_id or new.recipient_id <> old.recipient_id then
    raise exception 'request participants cannot be changed';
  end if;

  if old.status <> 'pending' then
    raise exception 'request already resolved';
  end if;

  if new.status = old.status then
    return new;
  end if;

  if new.status in ('accepted', 'rejected') then
    if auth.uid() <> old.recipient_id then
      raise exception 'only the recipient can respond to a request';
    end if;
    if new.status = 'accepted' then
      if not exists (select 1 from public.profiles where id = old.requester_id and is_active) then
        raise exception 'requester inactive';
      end if;
      if not exists (select 1 from public.profiles where id = old.recipient_id and is_active) then
        raise exception 'recipient inactive';
      end if;
      if exists (
        select 1 from public.connections c
        where c.user_a_id = least(old.requester_id, old.recipient_id)
          and c.user_b_id = greatest(old.requester_id, old.recipient_id)
      ) then
        raise exception 'already connected';
      end if;
    end if;
    new.responded_at := now();
  elsif new.status = 'cancelled' then
    if auth.uid() <> old.requester_id then
      raise exception 'only the requester can cancel';
    end if;
  else
    raise exception 'invalid status transition';
  end if;

  return new;
end;
$$;

create or replace function public.tg_connection_requests_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requester_name text;
  recipient_name text;
begin
  if tg_op = 'INSERT' then
    select coalesce(display_name, username, 'A SkillSwap member')
      into requester_name
      from public.profiles where id = new.requester_id;

    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.recipient_id,
      'connection_request_received',
      'New connection request',
      requester_name || ' wants to connect with you.',
      jsonb_build_object('request_id', new.id, 'requester_id', new.requester_id)
    );
    return new;
  end if;

  if old.status = 'pending' and new.status = 'accepted' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.requester_id,
      'connection_request_accepted',
      'Connection accepted',
      'Your connection request was accepted. You can now view contact details and arrange a session.',
      jsonb_build_object('request_id', new.id)
    );
  elsif old.status = 'pending' and new.status = 'rejected' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.requester_id,
      'connection_request_rejected',
      'Request declined',
      'Your connection request was declined.',
      jsonb_build_object('request_id', new.id)
    );
  elsif old.status = 'pending' and new.status = 'cancelled' then
    select coalesce(display_name, username, 'A SkillSwap member')
      into recipient_name
      from public.profiles where id = new.requester_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.recipient_id,
      'connection_request_cancelled',
      'Request cancelled',
      recipient_name || ' cancelled their connection request.',
      jsonb_build_object('request_id', new.id)
    );
  end if;

  return new;
end;
$$;

create or replace function public.tg_connection_requests_after_accept()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  conn_id uuid;
begin
  if old.status = 'pending' and new.status = 'accepted' then
    insert into public.connections (request_id, user_a_id, user_b_id)
    values (
      new.id,
      least(new.requester_id, new.recipient_id),
      greatest(new.requester_id, new.recipient_id)
    )
    on conflict (request_id) do nothing
    returning id into conn_id;

    if conn_id is null then
      select id into conn_id from public.connections where request_id = new.id;
    end if;

    if conn_id is not null then
      insert into public.learning_sessions (connection_id, requester_id, recipient_id)
      values (conn_id, new.requester_id, new.recipient_id)
      on conflict (connection_id) do nothing;

      insert into public.notifications (user_id, type, title, body, data)
      values (
        new.recipient_id,
        'connection_request_accepted',
        'You are connected',
        'You and ' || coalesce((select display_name from public.profiles where id = new.requester_id), 'your partner')
          || ' are now connected. You can confirm completion when your exchange is done.',
        jsonb_build_object('connection_id', conn_id)
      );
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.tg_learning_sessions_status()
returns trigger
language plpgsql
as $$
begin
  if new.requester_confirmed_at is not null and new.recipient_confirmed_at is not null then
    new.status := 'completed';
  elsif new.status = 'completed' then
    raise exception 'both participants must confirm completion';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.tg_set_updated_at();

drop trigger if exists guard_profiles on public.profiles;
create trigger guard_profiles
  before update on public.profiles
  for each row execute function public.tg_profiles_guard();

drop trigger if exists normalize_skills on public.skills;
create trigger normalize_skills
  before insert or update on public.skills
  for each row execute function public.tg_skills_normalize();

drop trigger if exists set_user_skills_updated_at on public.user_skills;
create trigger set_user_skills_updated_at
  before update on public.user_skills
  for each row execute function public.tg_set_updated_at();

drop trigger if exists set_connection_requests_updated_at on public.connection_requests;
create trigger set_connection_requests_updated_at
  before update on public.connection_requests
  for each row execute function public.tg_set_updated_at();

drop trigger if exists guard_connection_requests on public.connection_requests;
create trigger guard_connection_requests
  before update on public.connection_requests
  for each row execute function public.tg_connection_requests_guard();

drop trigger if exists notify_connection_requests on public.connection_requests;
create trigger notify_connection_requests
  after insert or update on public.connection_requests
  for each row execute function public.tg_connection_requests_notify();

drop trigger if exists after_accept_connection_requests on public.connection_requests;
create trigger after_accept_connection_requests
  after update on public.connection_requests
  for each row execute function public.tg_connection_requests_after_accept();

drop trigger if exists guard_learning_sessions_status on public.learning_sessions;
create trigger guard_learning_sessions_status
  before insert or update on public.learning_sessions
  for each row execute function public.tg_learning_sessions_status();

-- ---------------------------------------------------------------------------
-- User-facing RPCs
-- ---------------------------------------------------------------------------

create or replace function public.get_connection_contact(p_connection_id uuid)
returns table (user_id uuid, display_name text, phone_e164 text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  other_id uuid;
  is_user_active boolean;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select case
    when c.user_a_id = auth.uid() then c.user_b_id
    when c.user_b_id = auth.uid() then c.user_a_id
    else null
  end
  into other_id
  from public.connections c
  where c.id = p_connection_id;

  if other_id is null then
    raise exception 'not a participant of this connection';
  end if;

  select p.is_active into is_user_active from public.profiles p where p.id = other_id;
  if is_user_active is null or not is_user_active then
    raise exception 'this account is inactive';
  end if;

  return query
    select p.id, p.display_name, p.phone_e164
    from public.profiles p
    where p.id = other_id;
end;
$$;

create or replace function public.confirm_session_completion(p_session_id uuid)
returns public.learning_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.learning_sessions;
  partner uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s
  from public.learning_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'session not found';
  end if;

  if auth.uid() not in (s.requester_id, s.recipient_id) then
    raise exception 'not a participant of this session';
  end if;

  if s.status = 'completed' then
    return s;
  end if;

  if auth.uid() = s.requester_id then
    if s.requester_confirmed_at is null then
      update public.learning_sessions
      set requester_confirmed_at = now()
      where id = p_session_id
      returning * into s;

      partner := s.recipient_id;
      insert into public.notifications (user_id, type, title, body, data)
      values (
        partner,
        'completion_confirmed',
        'Partner confirmed completion',
        'Your partner marked the exchange complete. Confirm when you are ready.',
        jsonb_build_object('session_id', s.id, 'connection_id', s.connection_id)
      );
    end if;
  else
    if s.recipient_confirmed_at is null then
      update public.learning_sessions
      set recipient_confirmed_at = now()
      where id = p_session_id
      returning * into s;

      partner := s.requester_id;
      insert into public.notifications (user_id, type, title, body, data)
      values (
        partner,
        'completion_confirmed',
        'Partner confirmed completion',
        'Your partner marked the exchange complete. Confirm when you are ready.',
        jsonb_build_object('session_id', s.id, 'connection_id', s.connection_id)
      );
    end if;
  end if;

  select * into s from public.learning_sessions where id = p_session_id;

  if s.requester_confirmed_at is not null and s.recipient_confirmed_at is not null then
    insert into public.notifications (user_id, type, title, body, data)
    values
      (
        s.requester_id,
        'rating_available',
        'Ratings unlocked',
        'Both participants confirmed completion. You can now leave a review.',
        jsonb_build_object('session_id', s.id)
      ),
      (
        s.recipient_id,
        'rating_available',
        'Ratings unlocked',
        'Both participants confirmed completion. You can now leave a review.',
        jsonb_build_object('session_id', s.id)
      );
  end if;

  return s;
end;
$$;

create or replace function public.submit_review(
  p_session_id uuid,
  p_rating integer,
  p_comment text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.learning_sessions;
  r public.reviews;
  reviewee uuid;
  clean_comment text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'rating must be between 1 and 5';
  end if;

  clean_comment := nullif(trim(coalesce(p_comment, '')), '');
  if clean_comment is not null and char_length(clean_comment) > 1000 then
    raise exception 'review comment is too long';
  end if;

  select * into s from public.learning_sessions where id = p_session_id;
  if not found then
    raise exception 'session not found';
  end if;

  if auth.uid() not in (s.requester_id, s.recipient_id) then
    raise exception 'not a participant of this session';
  end if;

  if s.status <> 'completed'
    or s.requester_confirmed_at is null
    or s.recipient_confirmed_at is null then
    raise exception 'both participants must confirm completion before reviewing';
  end if;

  if exists (
    select 1 from public.reviews
    where session_id = p_session_id and reviewer_id = auth.uid()
  ) then
    raise exception 'already reviewed this session';
  end if;

  reviewee := case when auth.uid() = s.requester_id then s.recipient_id else s.requester_id end;

  insert into public.reviews (session_id, reviewer_id, reviewee_id, rating, comment)
  values (p_session_id, auth.uid(), reviewee, p_rating, clean_comment)
  returning * into r;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    reviewee,
    'review_received',
    'New review',
    'You received a ' || p_rating || '-star review.',
    jsonb_build_object('review_id', r.id, 'session_id', p_session_id)
  );

  return r;
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.notifications
  set read_at = now()
  where id = p_notification_id and user_id = auth.uid() and read_at is null;
end;
$$;

create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.notifications
  set read_at = now()
  where user_id = auth.uid() and read_at is null;
end;
$$;

create or replace function public.save_onboarding(
  p_display_name text,
  p_username text,
  p_bio text,
  p_phone_e164 text,
  p_preferred_language text,
  p_learning_mode public.learning_mode,
  p_teach jsonb,
  p_learn jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  skill_uuid uuid;
  prof_text text;
  teach_count integer;
  learn_count integer;
  unique_teach integer;
  unique_learn integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_display_name is null or char_length(trim(p_display_name)) < 2 or char_length(trim(p_display_name)) > 60 then
    raise exception 'display name must be 2 to 60 characters';
  end if;

  if p_username is null or lower(trim(p_username)) !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'invalid username';
  end if;

  if p_phone_e164 is null or trim(p_phone_e164) !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid phone number';
  end if;

  if p_preferred_language is null
    or char_length(trim(p_preferred_language)) < 2
    or char_length(trim(p_preferred_language)) > 40 then
    raise exception 'invalid preferred language';
  end if;

  if char_length(coalesce(p_bio, '')) > 500 then
    raise exception 'bio is too long';
  end if;

  if jsonb_typeof(p_teach) <> 'array' or jsonb_typeof(p_learn) <> 'array' then
    raise exception 'skills must be provided';
  end if;

  teach_count := jsonb_array_length(p_teach);
  learn_count := jsonb_array_length(p_learn);
  if teach_count < 1 or learn_count < 1 then
    raise exception 'add at least one teach and one learn skill';
  end if;
  if teach_count > 12 or learn_count > 12 then
    raise exception 'too many skills';
  end if;

  select count(distinct value ->> 'skill_id') into unique_teach from jsonb_array_elements(p_teach);
  select count(distinct value ->> 'skill_id') into unique_learn from jsonb_array_elements(p_learn);
  if unique_teach <> teach_count or unique_learn <> learn_count then
    raise exception 'duplicate skill in list';
  end if;

  if exists (
    select 1 from public.profiles
    where username = lower(trim(p_username)) and id <> auth.uid()
  ) then
    raise exception 'username already taken';
  end if;

  for item in select value from jsonb_array_elements(p_teach) loop
    begin
      skill_uuid := (item ->> 'skill_id')::uuid;
    exception when others then
      raise exception 'invalid skill';
    end;
    if not exists (select 1 from public.skills where id = skill_uuid) then
      raise exception 'skill not found';
    end if;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    if prof_text not in ('beginner', 'intermediate', 'advanced', 'expert') then
      raise exception 'invalid proficiency level';
    end if;
    if char_length(coalesce(item ->> 'description', '')) > 300 then
      raise exception 'skill description is too long';
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_learn) loop
    begin
      skill_uuid := (item ->> 'skill_id')::uuid;
    exception when others then
      raise exception 'invalid skill';
    end;
    if not exists (select 1 from public.skills where id = skill_uuid) then
      raise exception 'skill not found';
    end if;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    if prof_text not in ('beginner', 'intermediate', 'advanced', 'expert') then
      raise exception 'invalid proficiency level';
    end if;
    if char_length(coalesce(item ->> 'description', '')) > 300 then
      raise exception 'skill description is too long';
    end if;
  end loop;

  update public.profiles
  set
    display_name = trim(p_display_name),
    username = lower(trim(p_username)),
    bio = nullif(trim(coalesce(p_bio, '')), ''),
    phone_e164 = trim(p_phone_e164),
    preferred_language = trim(p_preferred_language),
    learning_mode = p_learning_mode
  where id = auth.uid();

  if not found then
    raise exception 'profile not found';
  end if;

  delete from public.user_skills where user_id = auth.uid();

  for item in select value from jsonb_array_elements(p_teach) loop
    skill_uuid := (item ->> 'skill_id')::uuid;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
    values (
      auth.uid(),
      skill_uuid,
      'teach',
      prof_text::public.proficiency_level,
      nullif(trim(coalesce(item ->> 'description', '')), '')
    );
  end loop;

  for item in select value from jsonb_array_elements(p_learn) loop
    skill_uuid := (item ->> 'skill_id')::uuid;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
    values (
      auth.uid(),
      skill_uuid,
      'learn',
      prof_text::public.proficiency_level,
      nullif(trim(coalesce(item ->> 'description', '')), '')
    );
  end loop;

  update public.profiles set onboarded = true where id = auth.uid();
end;
$$;

create or replace function public.get_my_profile()
returns public.profiles
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  p public.profiles;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into p from public.profiles where id = auth.uid();
  if not found then
    raise exception 'profile not found';
  end if;
  return p;
end;
$$;

create or replace function public.update_my_profile(
  p_display_name text,
  p_username text,
  p_bio text,
  p_phone_e164 text,
  p_preferred_language text,
  p_learning_mode public.learning_mode,
  p_avatar_url text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.profiles;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_display_name is null or char_length(trim(p_display_name)) < 2 or char_length(trim(p_display_name)) > 60 then
    raise exception 'display name must be 2 to 60 characters';
  end if;
  if p_username is null or lower(trim(p_username)) !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'invalid username';
  end if;
  if p_phone_e164 is null or trim(p_phone_e164) !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid phone number';
  end if;
  if p_preferred_language is null
    or char_length(trim(p_preferred_language)) < 2
    or char_length(trim(p_preferred_language)) > 40 then
    raise exception 'invalid preferred language';
  end if;
  if char_length(coalesce(p_bio, '')) > 500 then
    raise exception 'bio is too long';
  end if;
  if exists (
    select 1 from public.profiles
    where username = lower(trim(p_username)) and id <> auth.uid()
  ) then
    raise exception 'username already taken';
  end if;

  update public.profiles
  set
    display_name = trim(p_display_name),
    username = lower(trim(p_username)),
    bio = nullif(trim(coalesce(p_bio, '')), ''),
    phone_e164 = trim(p_phone_e164),
    preferred_language = trim(p_preferred_language),
    learning_mode = p_learning_mode,
    avatar_url = coalesce(nullif(trim(coalesce(p_avatar_url, '')), ''), avatar_url)
  where id = auth.uid()
  returning * into p;

  if not found then
    raise exception 'profile not found';
  end if;

  return p;
end;
$$;

create or replace function public.replace_user_skills(
  p_skill_type public.skill_type,
  p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  skill_uuid uuid;
  prof_text text;
  item_count integer;
  unique_count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'skills must be provided';
  end if;

  item_count := jsonb_array_length(p_items);
  if item_count < 1 then
    raise exception 'add at least one skill';
  end if;
  if item_count > 12 then
    raise exception 'too many skills';
  end if;

  select count(distinct value ->> 'skill_id') into unique_count from jsonb_array_elements(p_items);
  if unique_count <> item_count then
    raise exception 'duplicate skill in list';
  end if;

  for item in select value from jsonb_array_elements(p_items) loop
    begin
      skill_uuid := (item ->> 'skill_id')::uuid;
    exception when others then
      raise exception 'invalid skill';
    end;
    if not exists (select 1 from public.skills where id = skill_uuid) then
      raise exception 'skill not found';
    end if;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    if prof_text not in ('beginner', 'intermediate', 'advanced', 'expert') then
      raise exception 'invalid proficiency level';
    end if;
    if char_length(coalesce(item ->> 'description', '')) > 300 then
      raise exception 'skill description is too long';
    end if;
  end loop;

  delete from public.user_skills
  where user_id = auth.uid() and skill_type = p_skill_type;

  for item in select value from jsonb_array_elements(p_items) loop
    skill_uuid := (item ->> 'skill_id')::uuid;
    prof_text := coalesce(item ->> 'proficiency_level', 'intermediate');
    insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
    values (
      auth.uid(),
      skill_uuid,
      p_skill_type,
      prof_text::public.proficiency_level,
      nullif(trim(coalesce(item ->> 'description', '')), '')
    );
  end loop;
end;
$$;
-- Admin dashboard RPCs. Every function verifies admin membership server-side.

create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_users', (select count(*) from public.profiles where is_active),
    'onboarded_users', (select count(*) from public.profiles where onboarded),
    'pending_requests', (select count(*) from public.connection_requests where status = 'pending'),
    'accepted_connections', (select count(*) from public.connections),
    'completed_sessions', (select count(*) from public.learning_sessions where status = 'completed'),
    'reviews_count', (select count(*) from public.reviews),
    'average_rating', coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r), 0),
    'requests_today', (select count(*) from public.connection_requests where created_at >= date_trunc('day', now())),
    'completions_today', (
      select count(*) from public.learning_sessions
      where status = 'completed' and updated_at >= date_trunc('day', now())
    ),
    'generated_at', now()
  )
  into result;

  return result;
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lim integer;
  off integer;
  total bigint;
  rows jsonb;
  search text;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  lim := greatest(1, least(coalesce(p_limit, 25), 100));
  off := greatest(coalesce(p_offset, 0), 0);
  search := nullif(trim(coalesce(p_search, '')), '');

  select count(*) into total
  from public.profiles p
  where search is null
    or p.display_name ilike '%' || search || '%'
    or p.username ilike '%' || search || '%';

  select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc), '[]'::jsonb)
  into rows
  from (
    select
      p.id,
      p.username,
      p.display_name,
      p.preferred_language,
      p.learning_mode,
      p.onboarded,
      p.is_active,
      p.created_at,
      p.updated_at,
      (
        select count(*) from public.user_skills us
        where us.user_id = p.id and us.skill_type = 'teach'
      )::integer as teach_count,
      (
        select count(*) from public.user_skills us
        where us.user_id = p.id and us.skill_type = 'learn'
      )::integer as learn_count,
      (
        select round(avg(r.rating)::numeric, 2) from public.reviews r
        where r.reviewee_id = p.id
      ) as average_rating,
      (
        select count(*) from public.reviews r where r.reviewee_id = p.id
      )::integer as review_count
    from public.profiles p
    where search is null
      or p.display_name ilike '%' || search || '%'
      or p.username ilike '%' || search || '%'
    order by p.created_at desc
    limit lim offset off
  ) page;

  return jsonb_build_object('rows', rows, 'total', total, 'limit', lim, 'offset', off);
end;
$$;

create or replace function public.admin_list_requests(
  p_status text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lim integer;
  off integer;
  total bigint;
  rows jsonb;
  status_filter text;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  lim := greatest(1, least(coalesce(p_limit, 25), 100));
  off := greatest(coalesce(p_offset, 0), 0);
  status_filter := nullif(trim(coalesce(p_status, '')), '');

  select count(*) into total
  from public.connection_requests r
  where status_filter is null or r.status::text = status_filter;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc), '[]'::jsonb)
  into rows
  from (
    select
      r.id,
      r.status,
      r.message,
      r.created_at,
      r.responded_at,
      r.requester_id,
      r.recipient_id,
      rp.display_name as requester_name,
      rp.username as requester_username,
      cp.display_name as recipient_name,
      cp.username as recipient_username
    from public.connection_requests r
    join public.profiles rp on rp.id = r.requester_id
    join public.profiles cp on cp.id = r.recipient_id
    where status_filter is null or r.status::text = status_filter
    order by r.created_at desc
    limit lim offset off
  ) page;

  return jsonb_build_object('rows', rows, 'total', total, 'limit', lim, 'offset', off);
end;
$$;

create or replace function public.admin_list_sessions(
  p_status text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lim integer;
  off integer;
  total bigint;
  rows jsonb;
  status_filter text;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  lim := greatest(1, least(coalesce(p_limit, 25), 100));
  off := greatest(coalesce(p_offset, 0), 0);
  status_filter := nullif(trim(coalesce(p_status, '')), '');

  select count(*) into total
  from public.learning_sessions s
  where status_filter is null or s.status::text = status_filter;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.updated_at desc), '[]'::jsonb)
  into rows
  from (
    select
      s.id,
      s.connection_id,
      s.status,
      s.requester_id,
      s.recipient_id,
      s.requester_confirmed_at,
      s.recipient_confirmed_at,
      s.created_at,
      s.updated_at,
      rp.display_name as requester_name,
      rp.username as requester_username,
      cp.display_name as recipient_name,
      cp.username as recipient_username
    from public.learning_sessions s
    join public.profiles rp on rp.id = s.requester_id
    join public.profiles cp on cp.id = s.recipient_id
    where status_filter is null or s.status::text = status_filter
    order by s.updated_at desc
    limit lim offset off
  ) page;

  return jsonb_build_object('rows', rows, 'total', total, 'limit', lim, 'offset', off);
end;
$$;

create or replace function public.admin_list_reviews(
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lim integer;
  off integer;
  total bigint;
  rows jsonb;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  lim := greatest(1, least(coalesce(p_limit, 25), 100));
  off := greatest(coalesce(p_offset, 0), 0);

  select count(*) into total from public.reviews;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc), '[]'::jsonb)
  into rows
  from (
    select
      r.id,
      r.session_id,
      r.reviewer_id,
      r.reviewee_id,
      r.rating,
      r.comment,
      r.created_at,
      rv.display_name as reviewer_name,
      rv.username as reviewer_username,
      re.display_name as reviewee_name,
      re.username as reviewee_username
    from public.reviews r
    join public.profiles rv on rv.id = r.reviewer_id
    join public.profiles re on re.id = r.reviewee_id
    order by r.created_at desc
    limit lim offset off
  ) page;

  return jsonb_build_object('rows', rows, 'total', total, 'limit', lim, 'offset', off);
end;
$$;

create or replace function public.admin_set_user_active(
  p_user_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  before_row jsonb;
  after_row jsonb;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  if p_user_id is null then
    raise exception 'user is required';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'you cannot change your own account status';
  end if;

  select to_jsonb(p) into before_row from public.profiles p where p.id = p_user_id;
  if before_row is null then
    raise exception 'user not found';
  end if;

  update public.profiles
  set is_active = coalesce(p_is_active, false)
  where id = p_user_id;

  select to_jsonb(p) into after_row from public.profiles p where p.id = p_user_id;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, metadata)
  values (
    auth.uid(),
    'set_user_active',
    'profile',
    p_user_id,
    jsonb_build_object(
      'before', before_row -> 'is_active',
      'after', after_row -> 'is_active'
    )
  );
end;
$$;

create or replace function public.admin_list_audit(
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lim integer;
  off integer;
  total bigint;
  rows jsonb;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'not authorized';
  end if;

  lim := greatest(1, least(coalesce(p_limit, 50), 200));
  off := greatest(coalesce(p_offset, 0), 0);

  select count(*) into total from public.admin_audit_logs;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc), '[]'::jsonb)
  into rows
  from (
    select
      l.id,
      l.actor_id,
      l.action,
      l.target_type,
      l.target_id,
      l.metadata,
      l.created_at,
      a.display_name as actor_name,
      a.username as actor_username
    from public.admin_audit_logs l
    left join public.profiles a on a.id = l.actor_id
    order by l.created_at desc
    limit lim offset off
  ) page;

  return jsonb_build_object('rows', rows, 'total', total, 'limit', lim, 'offset', off);
end;
$$;
-- Row-level security, table grants, and function execution grants.

create or replace function public.has_complementary_skills(p_requester uuid, p_recipient uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.user_skills rt
      join public.user_skills rl on rl.skill_id = rt.skill_id
      where rt.user_id = p_recipient and rt.skill_type = 'teach'
        and rl.user_id = p_requester and rl.skill_type = 'learn'
    )
    and exists (
      select 1
      from public.user_skills rt
      join public.user_skills rl on rl.skill_id = rt.skill_id
      where rt.user_id = p_requester and rt.skill_type = 'teach'
        and rl.user_id = p_recipient and rl.skill_type = 'learn'
    );
$$;

alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.user_skills enable row level security;
alter table public.connection_requests enable row level security;
alter table public.connections enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.match_cache enable row level security;
alter table public.ai_requests enable row level security;

revoke all on table
  public.profiles,
  public.skills,
  public.user_skills,
  public.connection_requests,
  public.connections,
  public.learning_sessions,
  public.reviews,
  public.notifications,
  public.admin_users,
  public.admin_audit_logs,
  public.match_cache,
  public.ai_requests
from anon, authenticated;

-- phone_e164 is intentionally not selectable directly. Read it only through
-- get_connection_contact() (after an accepted connection) or get_my_profile().
grant select (
  id, display_name, username, bio, preferred_language, learning_mode,
  avatar_url, onboarded, is_active, created_at, updated_at
) on public.profiles to authenticated;

grant select on public.skills to authenticated;
grant select on public.user_skills to authenticated;
grant select on public.connection_requests to authenticated;
grant update (status) on public.connection_requests to authenticated;
grant select on public.connections to authenticated;
grant select on public.learning_sessions to authenticated;
grant select on public.reviews to authenticated;
grant select on public.notifications to authenticated;

create policy profiles_select_visible on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.am_i_admin()
    or (is_active and onboarded)
  );

create policy skills_select_all on public.skills
  for select to authenticated
  using (true);

create policy user_skills_select_all on public.user_skills
  for select to authenticated
  using (true);

create policy requests_select_participant on public.connection_requests
  for select to authenticated
  using (
    requester_id = auth.uid()
    or recipient_id = auth.uid()
    or public.am_i_admin()
  );

create policy requests_insert_valid on public.connection_requests
  for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and requester_id <> recipient_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active and p.onboarded
    )
    and exists (
      select 1 from public.profiles p
      where p.id = recipient_id and p.is_active and p.onboarded
    )
    and public.has_complementary_skills(requester_id, recipient_id)
    and not exists (
      select 1 from public.connections c
      where c.user_a_id = least(requester_id, recipient_id)
        and c.user_b_id = greatest(requester_id, recipient_id)
    )
    and not exists (
      select 1 from public.connection_requests r
      where r.status = 'pending'
        and (
          (r.requester_id = requester_id and r.recipient_id = recipient_id)
          or (r.requester_id = recipient_id and r.recipient_id = requester_id)
        )
    )
  );

create policy requests_update_participant on public.connection_requests
  for update to authenticated
  using (
    requester_id = auth.uid()
    or recipient_id = auth.uid()
  )
  with check (
    requester_id = auth.uid()
    or recipient_id = auth.uid()
  );

create policy connections_select_participant on public.connections
  for select to authenticated
  using (
    user_a_id = auth.uid()
    or user_b_id = auth.uid()
    or public.am_i_admin()
  );

create policy sessions_select_participant on public.learning_sessions
  for select to authenticated
  using (
    requester_id = auth.uid()
    or recipient_id = auth.uid()
    or public.am_i_admin()
  );

create policy reviews_select_participant on public.reviews
  for select to authenticated
  using (
    reviewer_id = auth.uid()
    or reviewee_id = auth.uid()
    or public.am_i_admin()
  );

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Function execution hardening
-- ---------------------------------------------------------------------------

revoke all on function public.is_admin(uuid) from public, anon, authenticated;
revoke all on function public.am_i_admin() from public, anon, authenticated;
revoke all on function public.tg_set_updated_at() from public, anon, authenticated;
revoke all on function public.tg_skills_normalize() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.tg_profiles_guard() from public, anon, authenticated;
revoke all on function public.tg_connection_requests_guard() from public, anon, authenticated;
revoke all on function public.tg_connection_requests_notify() from public, anon, authenticated;
revoke all on function public.tg_connection_requests_after_accept() from public, anon, authenticated;
revoke all on function public.tg_learning_sessions_status() from public, anon, authenticated;
revoke all on function public.has_complementary_skills(uuid, uuid) from public, anon, authenticated;

revoke all on function public.get_connection_contact(uuid) from public, anon, authenticated;
revoke all on function public.confirm_session_completion(uuid) from public, anon, authenticated;
revoke all on function public.submit_review(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
revoke all on function public.save_onboarding(text, text, text, text, text, public.learning_mode, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.get_my_profile() from public, anon, authenticated;
revoke all on function public.update_my_profile(text, text, text, text, text, public.learning_mode, text) from public, anon, authenticated;
revoke all on function public.replace_user_skills(public.skill_type, jsonb) from public, anon, authenticated;

revoke all on function public.admin_stats() from public, anon, authenticated;
revoke all on function public.admin_list_users(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_list_requests(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_list_sessions(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_list_reviews(integer, integer) from public, anon, authenticated;
revoke all on function public.admin_set_user_active(uuid, boolean) from public, anon, authenticated;
revoke all on function public.admin_list_audit(integer, integer) from public, anon, authenticated;

grant execute on function public.am_i_admin() to authenticated;
grant execute on function public.has_complementary_skills(uuid, uuid) to authenticated;

grant execute on function public.get_connection_contact(uuid) to authenticated;
grant execute on function public.confirm_session_completion(uuid) to authenticated;
grant execute on function public.submit_review(uuid, integer, text) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
grant execute on function public.save_onboarding(text, text, text, text, text, public.learning_mode, jsonb, jsonb) to authenticated;
grant execute on function public.get_my_profile() to authenticated;
grant execute on function public.update_my_profile(text, text, text, text, text, public.learning_mode, text) to authenticated;
grant execute on function public.replace_user_skills(public.skill_type, jsonb) to authenticated;

grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;
grant execute on function public.admin_list_requests(text, integer, integer) to authenticated;
grant execute on function public.admin_list_sessions(text, integer, integer) to authenticated;
grant execute on function public.admin_list_reviews(integer, integer) to authenticated;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;
grant execute on function public.admin_list_audit(integer, integer) to authenticated;
-- Public projections, avatar storage, and realtime notifications.

create or replace view public.public_profiles as
select
  p.id,
  p.username,
  p.display_name,
  p.bio,
  p.avatar_url,
  p.preferred_language,
  p.learning_mode,
  p.created_at,
  p.updated_at,
  (
    select round(avg(r.rating)::numeric, 2)
    from public.reviews r
    where r.reviewee_id = p.id
  ) as average_rating,
  (
    select count(*)::integer
    from public.reviews r
    where r.reviewee_id = p.id
  ) as review_count
from public.profiles p
where p.is_active and p.onboarded;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

alter table public.notifications replica identity full;
alter table public.connection_requests replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'connection_requests'
    ) then
      alter publication supabase_realtime add table public.connection_requests;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Post-migration reconciliation (idempotent; safe to re-run whole file)
-- ---------------------------------------------------------------------------

-- 1) The handle_new_user trigger (created above) only fires for NEW auth
--    users. Anyone who signed up while the schema was missing has no
--    profile row, and get_my_profile() raises 'profile not found' for
--    them. Backfill those users here, mirroring the trigger's display-name
--    logic (trim, max 60 chars, drop if shorter than 2).
insert into public.profiles (id, display_name)
select u.id, d.name
from auth.users u
cross join lateral (
  select case
    when char_length(trim(c.name)) < 2 then null
    else left(trim(c.name), 60)
  end as name
  from (
    select coalesce(
      nullif(u.raw_user_meta_data ->> 'display_name', ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      split_part(coalesce(u.email, ''), '@', 1)
    ) as name
  ) c
) d
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- 2) Starter skill catalogue: onboarding reads public.skills and an empty
--    table leaves nothing to pick. Add categories/skills freely later.
insert into public.skills (name, category)
select s.name, s.category
from (
  values
    ('Spanish', 'Languages'), ('English', 'Languages'), ('French', 'Languages'),
    ('German', 'Languages'), ('Mandarin', 'Languages'), ('Arabic', 'Languages'),
    ('Guitar', 'Music'), ('Piano', 'Music'), ('Singing', 'Music'),
    ('Music Production', 'Music'),
    ('Python', 'Programming'), ('JavaScript', 'Programming'), ('React Native', 'Programming'),
    ('SQL', 'Programming'), ('Excel', 'Programming'),
    ('Photography', 'Creative'), ('Video Editing', 'Creative'), ('Drawing', 'Creative'),
    ('Graphic Design', 'Creative'), ('Watercolor', 'Creative'),
    ('Yoga', 'Fitness'), ('Running', 'Fitness'), ('Strength Training', 'Fitness'),
    ('Swimming', 'Fitness'), ('Boxing', 'Fitness'),
    ('Cooking', 'Home & Life'), ('Baking', 'Home & Life'), ('Gardening', 'Home & Life'),
    ('Public Speaking', 'Professional'), ('Negotiation', 'Professional'),
    ('Project Management', 'Professional'), ('CV Writing', 'Professional'),
    ('Chess', 'Games'), ('Knitting', 'Crafts'), ('Woodworking', 'Crafts'), ('Pottery', 'Crafts')
) as s(name, category)
where not exists (
  select 1 from public.skills x where lower(x.name) = lower(trim(s.name))
);

-- 3) Make PostgREST pick the new functions up immediately instead of
--    waiting for its automatic schema-cache reload.
notify pgrst, 'reload schema';
