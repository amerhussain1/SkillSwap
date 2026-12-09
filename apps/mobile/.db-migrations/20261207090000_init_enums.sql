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
