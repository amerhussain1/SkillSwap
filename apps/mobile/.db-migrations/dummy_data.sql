-- ============================================================================
-- SkillSwap dummy data for testing matches + connections + requests.
-- Idempotent: safe to run multiple times.
--
-- BEFORE RUNNING: set @me to YOUR user id.
--   The script defaults to the Google account used during testing
--   (6bd5ca06-…). You can also look yours up with:
--     select id, display_name, onboarded from public.profiles;
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) Configuration — EDIT THE UUID IN THE NEXT LINE to your user id
--    (from: select id, display_name, onboarded from public.profiles;)
-- ---------------------------------------------------------------------------
do $$
declare
  me uuid := '6bd5ca06-d850-41bd-bdc4-a94b23897c4d';
  maya uuid;
  diego uuid;
  sara uuid;
  leo uuid;
begin
  if not exists (select 1 from public.profiles where id = me and onboarded) then
    raise exception 'Your profile (id %) is not onboarded yet — finish onboarding in the app first, then re-run this script.', me;
  end if;

  -- bcrypt for the dummy passwords. On hosted Supabase the extension lives
  -- in the 'extensions' schema; try that first, fall back to default schema.
  begin
    create extension if not exists pgcrypto with schema extensions;
  exception when others then
    begin
      create extension if not exists pgcrypto;
    exception when others then
      null;  -- crypt may already exist regardless of who wins below
    end;
  end;

  -- -------------------------------------------------------------------------
  -- 1) Dummy auth users (so their profile FK + login both work).
  --    Password for all: SkillSwap!2026
  --    If this step fails with "permission denied" on schema auth, sign the
  --    users up in the app instead (email sign-up) with the SAME emails and
  --    passwords, then re-run this script — everything below is by-email.
  -- -------------------------------------------------------------------------
  -- Each insert is guarded by email so re-runs never hit the unique
  -- email index (on conflict (id) alone would not catch an email clash).
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new, phone_change_token
  )
  select '00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
         'authenticated', 'authenticated', 'maya.dummy@skillswap.test',
         crypt('SkillSwap!2026', gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Maya Test"}'::jsonb,
         now(), now(), '', '', '', '', ''
  where not exists (
    select 1 from auth.users x where x.email = 'maya.dummy@skillswap.test'
  );

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new, phone_change_token
  )
  select '00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
         'authenticated', 'authenticated', 'diego.dummy@skillswap.test',
         crypt('SkillSwap!2026', gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Diego Test"}'::jsonb,
         now(), now(), '', '', '', '', ''
  where not exists (
    select 1 from auth.users x where x.email = 'diego.dummy@skillswap.test'
  );

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new, phone_change_token
  )
  select '00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333',
         'authenticated', 'authenticated', 'sara.dummy@skillswap.test',
         crypt('SkillSwap!2026', gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Sara Test"}'::jsonb,
         now(), now(), '', '', '', '', ''
  where not exists (
    select 1 from auth.users x where x.email = 'sara.dummy@skillswap.test'
  );

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new, phone_change_token
  )
  select '00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444',
         'authenticated', 'authenticated', 'leo.dummy@skillswap.test',
         crypt('SkillSwap!2026', gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Leo Test"}'::jsonb,
         now(), now(), '', '', '', '', ''
  where not exists (
    select 1 from auth.users x where x.email = 'leo.dummy@skillswap.test'
  );

  -- Email-provider identities (needed by GoTrue for password logins).
  -- auth.identities.id is uuid (PK (provider_id, id)); provider_id is text.
  insert into auth.identities (id, user_id, provider_id, provider, identity_data,
                               last_sign_in_at, created_at, updated_at)
  select u.id, u.id, u.id::text, 'email',
         jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
         now(), now(), now()
  from auth.users u
  where u.email in ('maya.dummy@skillswap.test','diego.dummy@skillswap.test',
                    'sara.dummy@skillswap.test','leo.dummy@skillswap.test')
    and not exists (
      select 1 from auth.identities i
      where i.provider = 'email' and i.provider_id = u.id::text
    );

  -- -------------------------------------------------------------------------
  -- 2) Resolve ids + onboard their profiles (mirrors what save_onboarding
  --    would produce; these updates pass the profiles guard trigger).
  -- -------------------------------------------------------------------------
  select id into maya  from auth.users u where u.email = 'maya.dummy@skillswap.test';
  select id into diego from auth.users u where u.email = 'diego.dummy@skillswap.test';
  select id into sara  from auth.users u where u.email = 'sara.dummy@skillswap.test';
  select id into leo   from auth.users u where u.email = 'leo.dummy@skillswap.test';

  -- handle_new_user trigger should have created their profile rows; insert
  -- guard here anyway so a missing trigger never breaks the script.
  insert into public.profiles (id, display_name)
  values (maya, 'Maya Test'), (diego, 'Diego Test'),
         (sara, 'Sara Test'), (leo, 'Leo Test')
  on conflict (id) do nothing;

  -- Profile fields FIRST (onboarded stays false — the guard trigger
  -- refuses onboarded=true until at least one teach + one learn skill
  -- exists, and skills are inserted in step 3).
  update public.profiles set
    username           = 'maya_test',
    bio                = 'Dummy tester — language + music swap partner.',
    phone_e164         = '+15551234001',
    preferred_language = 'English',
    learning_mode      = 'online'
  where id = maya and username is distinct from 'maya_test';

  update public.profiles set
    username           = 'diego_test',
    bio                = 'Dummy tester — swaps everything, loves both modes.',
    phone_e164         = '+15551234002',
    preferred_language = 'English',
    learning_mode      = 'either'
  where id = diego and username is distinct from 'diego_test';

  update public.profiles set
    username           = 'sara_test',
    bio                = 'Dummy tester — incoming-request receiver.',
    phone_e164         = '+15551234003',
    preferred_language = 'English',
    learning_mode      = 'in_person'
  where id = sara and username is distinct from 'sara_test';

  update public.profiles set
    username           = 'leo_test',
    bio                = 'Dummy tester — already-connected partner.',
    phone_e164         = '+15551234004',
    preferred_language = 'English',
    learning_mode      = 'online'
  where id = leo and username is distinct from 'leo_test';

  -- -------------------------------------------------------------------------
  -- 3) Complementary skills: every dummy teaches what YOU learn and learns
  --    what YOU teach — exactly what the matching + request policies call
  --    "complementary", so all of them show up as matches for you.
  -- -------------------------------------------------------------------------
  insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
  select d.id, s.skill_id, 'teach', 'intermediate'::public.proficiency_level,
         'Dummy skill (auto-generated for testing)'
  from (values (maya), (diego), (sara), (leo)) as d(id)
  cross join (
    select us.skill_id from public.user_skills us
    where us.user_id = me and us.skill_type = 'learn'
  ) s
  on conflict do nothing;

  insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
  select d.id, s.skill_id, 'learn', 'beginner'::public.proficiency_level,
         'Dummy skill (auto-generated for testing)'
  from (values (maya), (diego), (sara), (leo)) as d(id)
  cross join (
    select us.skill_id from public.user_skills us
    where us.user_id = me and us.skill_type = 'teach'
  ) s
  on conflict do nothing;

  -- Every dummy also gets one opinion of their own so Search never runs dry
  -- (only added if they have no other teach skill).
  insert into public.user_skills (user_id, skill_id, skill_type, proficiency_level, description)
  select d.id, sk.id, 'teach', 'advanced'::public.proficiency_level, 'Own specialty'
  from (values (maya), (diego), (sara), (leo)) as d(id)
  cross join lateral (
    select sk.id from public.skills sk
    where not exists (
      select 1 from public.user_skills us
      where us.user_id = d.id and us.skill_type = 'teach' and us.skill_id = sk.id
    )
    order by sk.created_at, sk.name
    limit 1
  ) sk
  where (
    select count(*) from public.user_skills us
    where us.user_id = d.id and us.skill_type = 'teach'
  ) < 2
  on conflict do nothing;

  -- NOW flip onboarded=true (skills exist, so the guard trigger passes).
  update public.profiles set onboarded = true
  where id in (maya, diego, sara, leo) and not onboarded;

  -- -------------------------------------------------------------------------
  -- 4) Requests & connections, inserted directly in their final state.
  --    The accept guard trigger only fires on UPDATE, so inserting
  --    pending/accepted rows bypasses it by design; side-effect
  --    notifications are written explicitly where needed.
  -- ------------------------------------------------------------------------

  -- 4a) TWO pending requests TO you → accept these from Requests screen
  insert into public.connection_requests
    (requester_id, recipient_id, status, message)
  values
    (maya,  me, 'pending', 'Hi! I would love to trade — I teach what you are learning!'),
    (diego, me, 'pending', 'Hola! Let us do an online exchange this week?')
  on conflict do nothing;

  -- 4b) ONE pending request FROM you → shows in "Sent", testable cancel
  insert into public.connection_requests
    (requester_id, recipient_id, status, message)
  select me, sara, 'pending', 'Hello Sara — sent from SQL dummy data.'
  where exists (
    select 1 from public.connection_requests r
    where r.requester_id = me and r.recipient_id = sara and r.status = 'pending'
  ) = false
  and not exists (
    select 1 from public.connections c
    where c.user_a_id = least(me, sara) and c.user_b_id = greatest(me, sara)
  );

  -- 4c) ONE already-accepted connection with Leo, inserted directly.
  --     The accept guard trigger only fires on UPDATE, so inserting the
  --     final state is allowed and rerun-safe. The notify trigger is
  --     silenced here (its INSERT branch would create a misleading
  --     "New connection request" notification for an already-accepted
  --     pair); the equivalent "You are connected" notification is added.
  alter table public.connection_requests disable trigger notify_connection_requests;

  insert into public.connection_requests
    (requester_id, recipient_id, status, message, responded_at)
  select leo, me, 'accepted', 'Accepted via SQL dummy data.', now()
  where not exists (
    select 1 from public.connection_requests r
    where r.requester_id = leo and r.recipient_id = me and r.status = 'accepted'
  )
  and not exists (
    select 1 from public.connections c
    where c.user_a_id = least(leo, me) and c.user_b_id = greatest(leo, me)
  );

  insert into public.connections (request_id, user_a_id, user_b_id)
  select r.id, least(r.requester_id, r.recipient_id), greatest(r.requester_id, r.recipient_id)
  from public.connection_requests r
  where r.requester_id = leo and r.recipient_id = me and r.status = 'accepted'
    and not exists (
      select 1 from public.connections c
      where c.user_a_id = least(leo, me) and c.user_b_id = greatest(leo, me)
    )
  on conflict (request_id) do nothing;

  insert into public.learning_sessions
    (connection_id, requester_id, recipient_id)
  select c.id, r.requester_id, r.recipient_id
  from public.connections c
  join public.connection_requests r on r.id = c.request_id
  where r.requester_id = leo and r.recipient_id = me and r.status = 'accepted'
  on conflict (connection_id) do nothing;

  insert into public.notifications (user_id, type, title, body, data)
  select me, 'connection_request_accepted', 'You are connected',
         'You and Leo Test are now connected. You can confirm completion when your exchange is done.',
         jsonb_build_object('connection_id', c.id)
  from public.connections c
  join public.connection_requests r on r.id = c.request_id
  where r.requester_id = leo and r.recipient_id = me and r.status = 'accepted'
    and not exists (
      select 1 from public.notifications n
      where n.user_id = me
        and n.type = 'connection_request_accepted'
        and n.data ->> 'connection_id' = c.id::text
    );

  alter table public.connection_requests enable trigger notify_connection_requests;

  -- Sanity summary
  raise notice 'dummy users onboarded: %', (select count(*) from public.profiles where username like '%_test');
  raise notice 'complementary skill rows: %', (select count(*) from public.user_skills where description like 'Dummy skill%');
  raise notice 'pending requests: %', (select count(*) from public.connection_requests where status = 'pending');
  raise notice 'accepted connections: %', (select count(*) from public.connections);
end $$;

notify pgrst, 'reload schema';
