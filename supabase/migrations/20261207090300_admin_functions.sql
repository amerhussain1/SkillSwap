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
