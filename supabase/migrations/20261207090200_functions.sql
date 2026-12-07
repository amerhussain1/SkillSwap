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
