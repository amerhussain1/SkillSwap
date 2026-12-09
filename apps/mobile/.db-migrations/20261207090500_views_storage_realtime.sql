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
