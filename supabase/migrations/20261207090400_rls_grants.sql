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
