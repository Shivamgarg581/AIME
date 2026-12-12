-- =============================================================================
-- AIME Platform — 0002: Row Level Security
-- Apply after 0001_schema.sql.
--
-- Model:
--   * RLS is ENABLED on every table. No policy = no access for
--     anon/authenticated.
--   * The app server uses the SERVICE-ROLE key for all writes (Telegram auth
--     is validated server-side; service_role bypasses RLS). The service-role
--     key must NEVER reach a browser / Telegram WebApp client.
--   * Direct client access (anon / authenticated Supabase Auth) is read-only:
--       - public catalogue rows (active tasks, games, announcements, ...)
--       - a signed-in user's OWN rows, mapped via users.auth_user_id
--   * points_ledger, revenue_*, reward_reserves and other financial tables
--     have NO insert/update/delete policy for anon/authenticated at all.
--     Points move only through the SECURITY DEFINER RPCs in 0003, which are
--     executable by service_role only.
--   * Admins (rows in admin_roles) can SELECT everything and write catalogue
--     content; they still cannot write financial tables from the client.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Map the Supabase Auth user (auth.uid()) to our users.id. SECURITY DEFINER
-- so the lookup itself is not blocked by RLS on users; search_path pinned.
create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.users where auth_user_id = auth.uid();
$$;

-- True when the signed-in user holds any admin role. SECURITY DEFINER so it
-- can read admin_roles regardless of that table's own policies (avoids
-- recursive-policy problems).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles ar
    join public.users u on u.id = ar.user_id
    where u.auth_user_id = auth.uid()
  );
$$;

revoke all on function public.current_app_user_id() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_app_user_id() to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enable RLS on every table + reset client privileges to least-privilege.
-- Supabase default privileges grant broadly on new public tables; RLS is the
-- real gate, but we also strip write grants from client roles so a future
-- permissive policy cannot accidentally expose writes. service_role keeps
-- full access (and bypasses RLS).
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
  all_tables text[] := array[
    'settings', 'seasons', 'users', 'sessions', 'points_ledger',
    'task_categories', 'tasks', 'task_submissions', 'task_completions',
    'ad_providers', 'ad_placements', 'ad_events', 'revenue_transactions',
    'revenue_allocations', 'reward_reserves', 'referrals', 'games',
    'game_sessions', 'game_scores', 'achievements', 'user_achievements',
    'wallet_addresses', 'notifications', 'announcements', 'support_tickets',
    'fraud_reports', 'admin_roles', 'audit_logs', 'airdrop_snapshots',
    'airdrop_allocations', 'redeem_codes', 'redeem_code_redemptions', 'checkins'
  ];
begin
  foreach t in array all_tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- SELECT grants for client roles on tables that have read policies below.
-- (Tables not listed — sessions, settings, revenue_*, reward_reserves,
-- ad_events, redeem_codes, audit_logs, admin_roles, fraud_reports,
-- airdrop_snapshots — are not directly readable by clients at all;
-- admins read them via a signed-in session only where a policy + grant
-- exist, otherwise through the server/service-role admin API.)
-- Public catalogue: readable by anon + authenticated (policies below
-- restrict to live rows only).
grant select on table
  public.task_categories, public.tasks, public.ad_providers,
  public.ad_placements, public.games, public.achievements,
  public.announcements, public.seasons
to anon, authenticated;

-- Own-row / admin tables: authenticated only (anon gets no grant at all).
grant select on table
  public.users, public.points_ledger, public.task_submissions,
  public.task_completions, public.referrals, public.game_sessions,
  public.game_scores, public.user_achievements, public.wallet_addresses,
  public.notifications, public.support_tickets, public.airdrop_allocations,
  public.redeem_code_redemptions, public.checkins
to authenticated;

-- Admin catalogue writes (policies below restrict these to admins).
grant insert, update, delete on table
  public.task_categories, public.tasks, public.games, public.achievements,
  public.announcements, public.seasons
to authenticated;

-- -----------------------------------------------------------------------------
-- Admin SELECT on every client-readable table.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'users', 'points_ledger', 'task_categories', 'tasks', 'task_submissions',
    'task_completions', 'ad_providers', 'ad_placements', 'referrals', 'games',
    'game_sessions', 'game_scores', 'achievements', 'user_achievements',
    'wallet_addresses', 'notifications', 'announcements', 'support_tickets',
    'seasons', 'airdrop_allocations', 'redeem_code_redemptions', 'checkins'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_admin_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (public.is_admin())',
      t || '_admin_select', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Public catalogue reads (anon + authenticated). Only live rows.
-- -----------------------------------------------------------------------------
drop policy if exists task_categories_public_select on public.task_categories;
create policy task_categories_public_select on public.task_categories
  for select to anon, authenticated using (is_active);

drop policy if exists tasks_public_select on public.tasks;
create policy tasks_public_select on public.tasks
  for select to anon, authenticated
  using (status = 'active'
         and (starts_at is null or starts_at <= now())
         and (ends_at is null or ends_at > now()));

drop policy if exists games_public_select on public.games;
create policy games_public_select on public.games
  for select to anon, authenticated using (is_active);

drop policy if exists achievements_public_select on public.achievements;
create policy achievements_public_select on public.achievements
  for select to anon, authenticated using (is_active);

drop policy if exists announcements_public_select on public.announcements;
create policy announcements_public_select on public.announcements
  for select to anon, authenticated
  using (status = 'published'
         and (published_at is null or published_at <= now())
         and (expires_at is null or expires_at > now()));

-- Seasons: everything except drafts is public (planned/active/ended).
drop policy if exists seasons_public_select on public.seasons;
create policy seasons_public_select on public.seasons
  for select to anon, authenticated using (status <> 'draft');

drop policy if exists ad_providers_public_select on public.ad_providers;
create policy ad_providers_public_select on public.ad_providers
  for select to anon, authenticated using (is_active);

drop policy if exists ad_placements_public_select on public.ad_placements;
create policy ad_placements_public_select on public.ad_placements
  for select to anon, authenticated using (is_active);

-- -----------------------------------------------------------------------------
-- Own-row reads for signed-in users. NOTE: deliberately SELECT-only.
-- There is no client INSERT/UPDATE/DELETE policy on any of these tables —
-- writes happen server-side (service_role) through the 0003 RPCs, which
-- enforce caps, cooldowns and idempotency that RLS alone cannot.
-- -----------------------------------------------------------------------------
drop policy if exists users_own_select on public.users;
create policy users_own_select on public.users
  for select to authenticated
  using (id = public.current_app_user_id());

drop policy if exists points_ledger_own_select on public.points_ledger;
create policy points_ledger_own_select on public.points_ledger
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists task_submissions_own_select on public.task_submissions;
create policy task_submissions_own_select on public.task_submissions
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists task_completions_own_select on public.task_completions;
create policy task_completions_own_select on public.task_completions
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists referrals_own_select on public.referrals;
create policy referrals_own_select on public.referrals
  for select to authenticated
  using (referrer_id = public.current_app_user_id()
         or referee_id = public.current_app_user_id());

drop policy if exists notifications_own_select on public.notifications;
create policy notifications_own_select on public.notifications
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists wallet_addresses_own_select on public.wallet_addresses;
create policy wallet_addresses_own_select on public.wallet_addresses
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists game_sessions_own_select on public.game_sessions;
create policy game_sessions_own_select on public.game_sessions
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists game_scores_own_select on public.game_scores;
create policy game_scores_own_select on public.game_scores
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists user_achievements_own_select on public.user_achievements;
create policy user_achievements_own_select on public.user_achievements
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists checkins_own_select on public.checkins;
create policy checkins_own_select on public.checkins
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists support_tickets_own_select on public.support_tickets;
create policy support_tickets_own_select on public.support_tickets
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists airdrop_allocations_own_select on public.airdrop_allocations;
create policy airdrop_allocations_own_select on public.airdrop_allocations
  for select to authenticated
  using (user_id = public.current_app_user_id());

drop policy if exists redeem_redemptions_own_select on public.redeem_code_redemptions;
create policy redeem_redemptions_own_select on public.redeem_code_redemptions
  for select to authenticated
  using (user_id = public.current_app_user_id());

-- -----------------------------------------------------------------------------
-- Admin catalogue writes. Financial tables (points_ledger,
-- revenue_transactions, revenue_allocations, reward_reserves, ad_events,
-- redeem_codes, settings, admin_roles, audit_logs, sessions) intentionally
-- get NO client write policy even for admins — those change only via the
-- server (service_role) so every change is validated and audited.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'task_categories', 'tasks', 'games', 'achievements', 'announcements', 'seasons'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_admin_write', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())',
      t || '_admin_write', t);
  end loop;
end $$;
