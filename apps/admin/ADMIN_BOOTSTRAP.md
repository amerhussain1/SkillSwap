# SkillSwap Admin Bootstrap — adding the first admin

There is **no self-service admin sign-up** in this app, on purpose.
Admin authority comes only from the `admin_users` table in Supabase
(`supabase/migrations/20261207090100_tables.sql`). The project owner
adds admins with SQL, in the Supabase Dashboard → SQL Editor (or `psql`
against the hosted database). Do this once per admin.

## Step 1 — Create the admin's auth account

In the Supabase Dashboard → **Authentication → Users → Add user**:

- Email: the admin's email address, e.g. `admin@example.com`
- Password: a strong password (the admin will use it to sign in at
  `/login`). Tick **Auto Confirm User** so the account can sign in
  immediately.

Or let the person sign up in the mobile app with email/password — either
way, you need their Auth user id for step 2.

## Step 2 — Find the Auth user id

In **Authentication → Users**, open the user and copy the **User UID**
(a UUID). Or run in the SQL Editor:

```sql
select id, email from auth.users where email = 'admin@example.com';
```

## Step 3 — Add the user to the admin allowlist

Run in the SQL Editor, replacing the UUID with the one from step 2:

```sql
insert into public.admin_users (user_id)
values ('00000000-0000-0000-0000-000000000000')
on conflict (user_id) do nothing;
```

Verify it worked:

```sql
select user_id, created_at from public.admin_users;
```

## Step 4 — Sign in and check

1. `cd apps/admin && cp .env.example .env.local` and fill
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` with the project's anon (publishable)
   key.
2. `npm install && npm run dev`, open http://localhost:3000/login.
3. Sign in with the admin email/password. The dashboard should load.
   A non-admin account is signed straight back out with an error.

## Removing an admin

```sql
delete from public.admin_users
where user_id = '00000000-0000-0000-0000-000000000000';
```

The account keeps its normal (non-admin) user access; it just can no
longer open the dashboard or call the `admin_*` RPCs.

## Safety notes

- Never share the service-role key with an admin, and never put it in
  this app. Admin power here comes from the `admin_users` row + the
  security-definer RPCs, not from a privileged key.
- The admin cannot deactivate their own account: `admin_set_user_active`
  rejects `p_user_id = auth.uid()`.
- Every activate/deactivate is written to `admin_audit_logs` by the
  database and is visible on the `/audit` page.
