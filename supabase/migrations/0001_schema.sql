-- =============================================================================
-- AIME Platform — 0001: core schema
-- PostgreSQL / Supabase. Apply first (see supabase/README.md).
--
-- Design principles:
--   * Points are an APPEND-ONLY ledger (points_ledger). users.points_balance /
--     pending_points are caches maintained transactionally by the RPCs in
--     0003; the ledger is the source of truth.
--   * Money is integer minor units (paise/cents) in bigint columns. No floats.
--   * Every externally-triggered credit carries a UNIQUE idempotency_key so
--     retries / webhook replays can never double-credit.
--   * No user, revenue or statistics rows are created here or in seed.sql.
--     This file only creates structure.
-- Idempotent where practical (IF NOT EXISTS / guarded enum creation) so a
-- re-run in the SQL editor does not explode, but migrations should still be
-- applied once, in order, via the Supabase CLI.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
do $$
begin
  create type public.user_status as enum ('active', 'suspended', 'banned');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.ledger_status as enum ('verified', 'pending', 'reversed');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.task_type as enum
    ('quiz', 'survey', 'lesson', 'community', 'referral', 'social', 'custom');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.task_status as enum ('draft', 'active', 'paused', 'archived');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.submission_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.ad_event_type as enum
    ('impression', 'click', 'completed', 'rewarded', 'invalid');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.revenue_status as enum
    ('pending', 'settled', 'adjusted', 'refunded');
exception when duplicate_object then null;
end $$;

-- Buckets that settled revenue is split into. The split itself lives in
-- settings ('allocation_bps') and is snapshotted per transaction in
-- revenue_allocations, so changing settings never rewrites history.
do $$
begin
  create type public.allocation_bucket as enum
    ('reward_reserve', 'operations', 'growth', 'treasury');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.referral_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.game_session_status as enum
    ('issued', 'submitted', 'expired', 'invalidated');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.season_status as enum
    ('draft', 'planned', 'active', 'ended', 'archived');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.ticket_status as enum ('open', 'pending', 'resolved', 'closed');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.fraud_status as enum ('open', 'reviewing', 'confirmed', 'dismissed');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.admin_role_name as enum
    ('super_admin', 'admin', 'moderator', 'support', 'analyst');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.airdrop_snapshot_status as enum
    ('draft', 'finalized', 'distributed', 'cancelled');
exception when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- updated_at helper (attached to tables further below)
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- settings: key/value jsonb configuration.
--   'allocation_bps' default (seeded): reward_reserve 5000, operations 2500,
--   growth 1500, treasury 1000  (= 50% / 25% / 15% / 10%, sums to 10000 bps).
-- -----------------------------------------------------------------------------
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid,  -- FK to users added after users exists (below)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- seasons: earning periods. A season is only 'active' once an admin starts
-- it; seed.sql creates the Genesis season as 'planned' with NULL dates —
-- no launch date is claimed anywhere in this schema.
-- -----------------------------------------------------------------------------
create table if not exists public.seasons (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text,
  status      public.season_status not null default 'draft',
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint seasons_dates_sane check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- -----------------------------------------------------------------------------
-- users: one row per person. Identity is Telegram-first (telegram_id);
-- auth_user_id optionally links a Supabase Auth user for direct client reads
-- under RLS (see 0002). points_balance / pending_points are caches of the
-- ledger, updated only inside the 0003 RPCs under a row lock.
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id             uuid primary key default gen_random_uuid(),
  auth_user_id   uuid unique references auth.users (id) on delete set null,
  telegram_id    bigint unique,
  username       text,
  referral_code  text not null unique,
  referred_by    uuid references public.users (id) on delete set null,
  status         public.user_status not null default 'active',
  language       text not null default 'en',
  points_balance bigint not null default 0,
  pending_points bigint not null default 0,
  last_seen_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint users_telegram_id_positive check (telegram_id is null or telegram_id > 0),
  constraint users_referral_code_len check (char_length(referral_code) between 4 and 32),
  constraint users_not_self_referred check (referred_by is null or referred_by <> id),
  constraint users_points_balance_nonneg check (points_balance >= 0),
  constraint users_pending_points_nonneg check (pending_points >= 0)
);

-- Case-insensitive username uniqueness (NULL usernames allowed, many of them).
create unique index if not exists users_username_lower_uidx
  on public.users (lower(username)) where username is not null;
create index if not exists users_referred_by_idx on public.users (referred_by);
create index if not exists users_status_idx on public.users (status);
create index if not exists users_created_at_idx on public.users (created_at);

-- Now that users exists, wire settings.updated_by.
do $$
begin
  alter table public.settings
    add constraint settings_updated_by_fk
    foreign key (updated_by) references public.users (id) on delete set null;
exception when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- sessions: server-issued app sessions (e.g. after Telegram initData
-- validation). Only a HASH of the session token is stored, never the token.
-- No RLS read policy is granted on this table (0002) — service-role only.
-- -----------------------------------------------------------------------------
create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  token_hash   text not null unique,
  user_agent   text,
  device_info  jsonb not null default '{}'::jsonb,
  expires_at   timestamptz not null,
  revoked_at   timestamptz,
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists sessions_expires_at_idx on public.sessions (expires_at);

-- -----------------------------------------------------------------------------
-- points_ledger: APPEND-ONLY. One row per points movement.
--   amount_points  signed; credits positive, debits negative, never 0.
--   balance_after  the user's verified points_balance immediately after this
--                  entry took effect. For a 'pending' entry it is the
--                  (unchanged) verified balance at creation; it is rewritten
--                  once, by the transition RPC, when the entry verifies.
--   idempotency_key UNIQUE — the core anti-double-credit guarantee.
--   status         verified = spendable now; pending = awaiting verification
--                  (counted in users.pending_points); reversed = undone.
-- UPDATE/DELETE are blocked by trigger in 0003 (status transitions only,
-- and only through the RPC). There are no client write policies (0002).
-- -----------------------------------------------------------------------------
create table if not exists public.points_ledger (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete restrict,
  amount_points    bigint not null,
  balance_after    bigint not null,
  reason           text not null,
  source_type      text not null,   -- 'task','checkin','ad','game','referral','redeem','admin','reversal',...
  source_id        text,            -- id of the originating row, as text (uuid or slug)
  idempotency_key  text not null unique,
  status           public.ledger_status not null default 'verified',
  season_id        uuid references public.seasons (id) on delete set null,
  reverses_entry_id uuid references public.points_ledger (id) on delete restrict,
  metadata         jsonb not null default '{}'::jsonb,
  status_changed_at timestamptz,
  created_at       timestamptz not null default now(),
  constraint points_ledger_amount_nonzero check (amount_points <> 0),
  constraint points_ledger_balance_after_nonneg check (balance_after >= 0)
);
create index if not exists points_ledger_user_created_idx
  on public.points_ledger (user_id, created_at desc);
create index if not exists points_ledger_user_status_idx
  on public.points_ledger (user_id, status);
create index if not exists points_ledger_season_idx on public.points_ledger (season_id);
create index if not exists points_ledger_source_idx
  on public.points_ledger (source_type, source_id);
create index if not exists points_ledger_created_at_idx on public.points_ledger (created_at);

-- -----------------------------------------------------------------------------
-- Tasks
-- -----------------------------------------------------------------------------
create table if not exists public.task_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text,
  icon        text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- frequency defines the completion period; the server derives period_key
-- ('once', '2026-12-12', '2026-W50', season slug, ...) and
-- task_completions enforces one completion per user+task+period.
-- Daily check-in is intentionally NOT a task (see checkins table).
create table if not exists public.tasks (
  id                uuid primary key default gen_random_uuid(),
  category_id       uuid references public.task_categories (id) on delete set null,
  slug              text not null unique,
  title             text not null,
  description       text,
  task_type         public.task_type not null,
  points_reward     bigint not null default 0,
  verification_mode text not null default 'auto',
  frequency         text not null default 'once',
  requires_proof    boolean not null default false,
  external_url      text,
  config            jsonb not null default '{}'::jsonb,
  status            public.task_status not null default 'draft',
  starts_at         timestamptz,
  ends_at           timestamptz,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint tasks_points_reward_nonneg check (points_reward >= 0),
  constraint tasks_verification_mode check (verification_mode in ('auto', 'manual', 'external')),
  constraint tasks_frequency check (frequency in ('once', 'daily', 'weekly', 'seasonal')),
  constraint tasks_dates_sane check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists tasks_category_id_idx on public.tasks (category_id);
create index if not exists tasks_status_idx on public.tasks (status);
create index if not exists tasks_type_idx on public.tasks (task_type);

create table if not exists public.task_submissions (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  status      public.submission_status not null default 'pending',
  proof       jsonb not null default '{}'::jsonb,
  reviewed_by uuid references public.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists task_submissions_user_idx on public.task_submissions (user_id, created_at desc);
create index if not exists task_submissions_task_idx on public.task_submissions (task_id);
create index if not exists task_submissions_status_idx on public.task_submissions (status);
-- At most one open (pending) submission per user+task.
create unique index if not exists task_submissions_one_pending_uidx
  on public.task_submissions (user_id, task_id) where status = 'pending';

create table if not exists public.task_completions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users (id) on delete cascade,
  task_id         uuid not null references public.tasks (id) on delete cascade,
  period_key      text not null,
  submission_id   uuid references public.task_submissions (id) on delete set null,
  points_awarded  bigint not null default 0,
  ledger_entry_id uuid references public.points_ledger (id) on delete restrict,
  completed_at    timestamptz not null default now(),
  constraint task_completions_unique_period unique (user_id, task_id, period_key),
  constraint task_completions_points_nonneg check (points_awarded >= 0)
);
create index if not exists task_completions_task_idx on public.task_completions (task_id);
create index if not exists task_completions_user_idx on public.task_completions (user_id, completed_at desc);

-- -----------------------------------------------------------------------------
-- Ads & revenue
-- -----------------------------------------------------------------------------
create table if not exists public.ad_providers (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  is_active  boolean not null default false,
  config     jsonb not null default '{}'::jsonb,  -- non-secret config only; keys live in env/vault
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ad_placements (
  id               uuid primary key default gen_random_uuid(),
  provider_id      uuid not null references public.ad_providers (id) on delete cascade,
  slug             text not null unique,
  name             text not null,
  format           text not null default 'rewarded',
  points_reward    bigint not null default 0,
  cooldown_seconds integer not null default 60,
  daily_cap        integer,  -- max rewarded events per user per day; NULL = no cap
  is_active        boolean not null default false,
  config           jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint ad_placements_format check (format in ('rewarded', 'interstitial', 'banner', 'native')),
  constraint ad_placements_points_nonneg check (points_reward >= 0),
  constraint ad_placements_cooldown_nonneg check (cooldown_seconds >= 0),
  constraint ad_placements_daily_cap_positive check (daily_cap is null or daily_cap > 0)
);
create index if not exists ad_placements_provider_idx on public.ad_placements (provider_id);
create index if not exists ad_placements_active_idx on public.ad_placements (is_active);

-- One row per provider-reported event. UNIQUE(provider_id, provider_event_id)
-- makes webhook / SDK callback replays harmless.
create table if not exists public.ad_events (
  id               uuid primary key default gen_random_uuid(),
  provider_id      uuid not null references public.ad_providers (id) on delete restrict,
  placement_id     uuid references public.ad_placements (id) on delete set null,
  user_id          uuid references public.users (id) on delete set null,
  provider_event_id text not null,
  event_type       public.ad_event_type not null,
  points_awarded   bigint not null default 0,
  ledger_entry_id  uuid references public.points_ledger (id) on delete restrict,
  metadata         jsonb not null default '{}'::jsonb,
  occurred_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  constraint ad_events_unique_provider_event unique (provider_id, provider_event_id),
  constraint ad_events_points_nonneg check (points_awarded >= 0)
);
create index if not exists ad_events_user_idx on public.ad_events (user_id, created_at desc);
create index if not exists ad_events_placement_idx on public.ad_events (placement_id);
create index if not exists ad_events_user_placement_type_idx
  on public.ad_events (user_id, placement_id, event_type, created_at desc);

-- Money actually received from a provider. amount_minor is integer minor
-- units of `currency` (e.g. paise for INR, cents for USD). Only rows that
-- reach 'settled' are allocated (see record_settled_revenue in 0003);
-- 'adjusted' / 'refunded' rows record later corrections as their own rows.
create table if not exists public.revenue_transactions (
  id                 uuid primary key default gen_random_uuid(),
  provider_id        uuid references public.ad_providers (id) on delete set null,
  provider_reference text,
  amount_minor       bigint not null,
  currency           char(3) not null,
  status             public.revenue_status not null default 'pending',
  occurred_at        timestamptz not null default now(),
  settled_at         timestamptz,
  metadata           jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint revenue_amount_positive check (amount_minor > 0),
  constraint revenue_currency_iso check (currency ~ '^[A-Z]{3}$')
);
create unique index if not exists revenue_provider_reference_uidx
  on public.revenue_transactions (provider_id, provider_reference)
  where provider_reference is not null;
create index if not exists revenue_status_idx on public.revenue_transactions (status);
create index if not exists revenue_provider_idx on public.revenue_transactions (provider_id);
create index if not exists revenue_settled_at_idx on public.revenue_transactions (settled_at);

-- The split of one settled transaction, recorded AT SETTLEMENT with the bps
-- that were in force then. Immutable snapshot: later settings changes do
-- not alter these rows, and the parts always sum to the transaction amount
-- (largest-remainder rounding in 0003).
create table if not exists public.revenue_allocations (
  id                     uuid primary key default gen_random_uuid(),
  revenue_transaction_id uuid not null references public.revenue_transactions (id) on delete restrict,
  bucket                 public.allocation_bucket not null,
  bps                    integer not null,
  amount_minor           bigint not null,
  currency               char(3) not null,
  created_at             timestamptz not null default now(),
  constraint revenue_allocations_unique_bucket unique (revenue_transaction_id, bucket),
  constraint revenue_allocations_bps_range check (bps between 0 and 10000),
  constraint revenue_allocations_amount_nonneg check (amount_minor >= 0),
  constraint revenue_allocations_currency_iso check (currency ~ '^[A-Z]{3}$')
);
create index if not exists revenue_allocations_bucket_idx
  on public.revenue_allocations (bucket, created_at desc);

-- Running reward-reserve balance per currency, incremented by the
-- reward_reserve allocation at settlement. This is the pool that backs
-- future rewards/airdrop — it only ever grows from real settled revenue.
create table if not exists public.reward_reserves (
  id                    uuid primary key default gen_random_uuid(),
  currency              char(3) not null unique,
  balance_minor         bigint not null default 0,
  total_allocated_minor bigint not null default 0,
  total_disbursed_minor bigint not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint reward_reserves_currency_iso check (currency ~ '^[A-Z]{3}$'),
  constraint reward_reserves_balance_nonneg check (balance_minor >= 0),
  constraint reward_reserves_totals_nonneg
    check (total_allocated_minor >= 0 and total_disbursed_minor >= 0)
);

-- -----------------------------------------------------------------------------
-- Referrals: one row per referred user (referee is UNIQUE — a user can only
-- ever be referred once). Reward is paid only on qualification
-- (qualify_referral in 0003), never merely for signing up.
-- -----------------------------------------------------------------------------
create table if not exists public.referrals (
  id                  uuid primary key default gen_random_uuid(),
  referrer_id         uuid not null references public.users (id) on delete cascade,
  referee_id          uuid not null unique references public.users (id) on delete cascade,
  status              public.referral_status not null default 'pending',
  qualifying_activity text,
  qualified_at        timestamptz,
  reward_points       bigint not null default 0,
  ledger_entry_id     uuid references public.points_ledger (id) on delete restrict,
  rejection_reason    text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint referrals_not_self check (referrer_id <> referee_id),
  constraint referrals_reward_nonneg check (reward_points >= 0)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, status);
create index if not exists referrals_status_idx on public.referrals (status);

-- -----------------------------------------------------------------------------
-- Games. id is the stable slug the client uses (seeded in seed.sql).
-- max_points is the hard server-side cap on points per session;
-- min/max_duration_seconds bound a plausible play time.
-- -----------------------------------------------------------------------------
create table if not exists public.games (
  id                   text primary key,
  name                 text not null,
  description          text,
  category             text,
  max_points           bigint not null,
  min_duration_seconds integer not null default 5,
  max_duration_seconds integer not null default 600,
  cooldown_seconds     integer not null default 30,
  daily_cap            integer,  -- max rewarded sessions per user per day; NULL = no cap
  is_active            boolean not null default true,
  config               jsonb not null default '{}'::jsonb,
  sort_order           integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint games_max_points_positive check (max_points > 0),
  constraint games_duration_sane
    check (min_duration_seconds >= 0 and max_duration_seconds > min_duration_seconds),
  constraint games_cooldown_nonneg check (cooldown_seconds >= 0),
  constraint games_daily_cap_positive check (daily_cap is null or daily_cap > 0)
);
create index if not exists games_active_idx on public.games (is_active, sort_order);

-- Server-issued play session. The client cannot invent one: submit_game_score
-- (0003) only accepts scores for an 'issued', unexpired session it created,
-- bound by nonce. seed drives deterministic/procedural content for the
-- session and lets the server reproduce a run when validating.
create table if not exists public.game_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  game_id      text not null references public.games (id) on delete restrict,
  seed         text not null,
  nonce        text not null unique,
  status       public.game_session_status not null default 'issued',
  issued_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  submitted_at timestamptz,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists game_sessions_user_game_idx
  on public.game_sessions (user_id, game_id, created_at desc);
create index if not exists game_sessions_status_idx on public.game_sessions (status, expires_at);

create table if not exists public.game_scores (
  id               uuid primary key default gen_random_uuid(),
  session_id       uuid not null unique references public.game_sessions (id) on delete cascade,
  user_id          uuid not null references public.users (id) on delete cascade,
  game_id          text not null references public.games (id) on delete restrict,
  score            bigint not null,
  points_awarded   bigint not null default 0,
  duration_seconds integer,
  is_valid         boolean not null default true,
  invalid_reason   text,
  ledger_entry_id  uuid references public.points_ledger (id) on delete restrict,
  created_at       timestamptz not null default now(),
  constraint game_scores_score_nonneg check (score >= 0),
  constraint game_scores_points_nonneg check (points_awarded >= 0)
);
create index if not exists game_scores_user_idx on public.game_scores (user_id, created_at desc);
create index if not exists game_scores_game_score_idx
  on public.game_scores (game_id, score desc) where is_valid;

-- -----------------------------------------------------------------------------
-- Achievements
-- -----------------------------------------------------------------------------
create table if not exists public.achievements (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  description   text,
  icon          text,
  points_reward bigint not null default 0,
  criteria      jsonb not null default '{}'::jsonb,
  is_active     boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint achievements_points_nonneg check (points_reward >= 0)
);

create table if not exists public.user_achievements (
  user_id         uuid not null references public.users (id) on delete cascade,
  achievement_id  uuid not null references public.achievements (id) on delete cascade,
  ledger_entry_id uuid references public.points_ledger (id) on delete restrict,
  unlocked_at     timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
create index if not exists user_achievements_achievement_idx
  on public.user_achievements (achievement_id);

-- -----------------------------------------------------------------------------
-- Wallet addresses (Solana). ownership_verified is only set after the user
-- signs verification_challenge before challenge_expires_at (server-side
-- signature check). An address can belong to only one user.
-- -----------------------------------------------------------------------------
create table if not exists public.wallet_addresses (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.users (id) on delete cascade,
  network                text not null default 'solana',
  address                text not null,
  ownership_verified     boolean not null default false,
  verification_challenge text,
  challenge_expires_at   timestamptz,
  verified_at            timestamptz,
  is_primary             boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint wallet_network_solana check (network = 'solana'),
  constraint wallet_address_len check (char_length(address) between 32 and 44),
  constraint wallet_unique_address unique (network, address)
);
create index if not exists wallet_addresses_user_idx on public.wallet_addresses (user_id);
create unique index if not exists wallet_one_primary_uidx
  on public.wallet_addresses (user_id, network) where is_primary;

-- -----------------------------------------------------------------------------
-- Notifications & announcements
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id) where read_at is null;

create table if not exists public.announcements (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  title        text not null,
  body         text not null,
  status       text not null default 'draft',
  published_at timestamptz,
  expires_at   timestamptz,
  created_by   uuid references public.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint announcements_status check (status in ('draft', 'published', 'archived'))
);
create index if not exists announcements_status_idx
  on public.announcements (status, published_at desc);

-- -----------------------------------------------------------------------------
-- Support & fraud
-- -----------------------------------------------------------------------------
create table if not exists public.support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  subject     text not null,
  body        text not null,
  category    text,
  status      public.ticket_status not null default 'open',
  priority    text not null default 'normal',
  assigned_to uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint support_tickets_priority check (priority in ('low', 'normal', 'high', 'urgent'))
);
create index if not exists support_tickets_user_idx
  on public.support_tickets (user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status);

create table if not exists public.fraud_reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid references public.users (id) on delete set null,
  reported_user_id uuid references public.users (id) on delete set null,
  category         text not null,
  description      text not null,
  evidence         jsonb not null default '{}'::jsonb,
  status           public.fraud_status not null default 'open',
  reviewed_by      uuid references public.users (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists fraud_reports_reported_idx on public.fraud_reports (reported_user_id);
create index if not exists fraud_reports_status_idx on public.fraud_reports (status, created_at desc);

-- -----------------------------------------------------------------------------
-- Admin & audit
-- -----------------------------------------------------------------------------
create table if not exists public.admin_roles (
  user_id    uuid not null references public.users (id) on delete cascade,
  role       public.admin_role_name not null,
  granted_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index if not exists admin_roles_role_idx on public.admin_roles (role);

-- Append-only (trigger in 0003 blocks UPDATE/DELETE).
create table if not exists public.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users (id) on delete set null,
  actor_type    text not null default 'system',
  action        text not null,
  entity_type   text not null,
  entity_id     text,
  before_data   jsonb,
  after_data    jsonb,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  constraint audit_logs_actor_type check (actor_type in ('user', 'admin', 'system', 'service'))
);
create index if not exists audit_logs_entity_idx
  on public.audit_logs (entity_type, entity_id, created_at desc);
create index if not exists audit_logs_actor_idx
  on public.audit_logs (actor_user_id, created_at desc);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- -----------------------------------------------------------------------------
-- Airdrop snapshots & allocations. A snapshot freezes points at a moment;
-- allocations are computed from it (server-side) against the reward reserve
-- that actually exists. Nothing here promises a token amount or a date.
-- -----------------------------------------------------------------------------
create table if not exists public.airdrop_snapshots (
  id                    uuid primary key default gen_random_uuid(),
  season_id             uuid references public.seasons (id) on delete set null,
  name                  text not null,
  status                public.airdrop_snapshot_status not null default 'draft',
  snapshot_at           timestamptz,
  total_points          bigint not null default 0,
  total_token_base_units bigint not null default 0,
  token_symbol          text not null default 'AIME',
  merkle_root           text,
  created_by            uuid references public.users (id) on delete set null,
  finalized_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint airdrop_snapshots_totals_nonneg
    check (total_points >= 0 and total_token_base_units >= 0)
);
create index if not exists airdrop_snapshots_season_idx on public.airdrop_snapshots (season_id);
create index if not exists airdrop_snapshots_status_idx on public.airdrop_snapshots (status);

create table if not exists public.airdrop_allocations (
  id                 uuid primary key default gen_random_uuid(),
  snapshot_id        uuid not null references public.airdrop_snapshots (id) on delete cascade,
  user_id            uuid not null references public.users (id) on delete restrict,
  wallet_address     text,
  points_at_snapshot bigint not null default 0,
  token_base_units   bigint not null default 0,
  claim_status       text not null default 'pending',
  claimed_at         timestamptz,
  tx_signature       text,
  created_at         timestamptz not null default now(),
  constraint airdrop_allocations_unique_user unique (snapshot_id, user_id),
  constraint airdrop_allocations_claim_status
    check (claim_status in ('pending', 'claimed', 'expired', 'forfeited')),
  constraint airdrop_allocations_amounts_nonneg
    check (points_at_snapshot >= 0 and token_base_units >= 0)
);
create index if not exists airdrop_allocations_user_idx on public.airdrop_allocations (user_id);
create index if not exists airdrop_allocations_claim_idx
  on public.airdrop_allocations (snapshot_id, claim_status);

-- -----------------------------------------------------------------------------
-- Redeem codes. Only the SHA-256 hex hash of a code is stored
-- (code_hash = encode(sha256(convert_to(upper(trim(code)),'UTF8')),'hex')),
-- so a database leak does not leak usable codes. code_hint is a safe label
-- for admins (e.g. campaign name), never the code itself.
-- -----------------------------------------------------------------------------
create table if not exists public.redeem_codes (
  id               uuid primary key default gen_random_uuid(),
  code_hash        text not null unique,
  code_hint        text,
  points_reward    bigint not null,
  max_redemptions  integer,
  redemption_count integer not null default 0,
  season_id        uuid references public.seasons (id) on delete set null,
  is_active        boolean not null default true,
  starts_at        timestamptz,
  expires_at       timestamptz,
  created_by       uuid references public.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint redeem_codes_points_positive check (points_reward > 0),
  constraint redeem_codes_max_positive check (max_redemptions is null or max_redemptions > 0),
  constraint redeem_codes_count_sane
    check (redemption_count >= 0
           and (max_redemptions is null or redemption_count <= max_redemptions)),
  constraint redeem_codes_dates_sane
    check (expires_at is null or starts_at is null or expires_at > starts_at)
);
create index if not exists redeem_codes_active_idx on public.redeem_codes (is_active, expires_at);

create table if not exists public.redeem_code_redemptions (
  id              uuid primary key default gen_random_uuid(),
  redeem_code_id  uuid not null references public.redeem_codes (id) on delete restrict,
  user_id         uuid not null references public.users (id) on delete cascade,
  ledger_entry_id uuid references public.points_ledger (id) on delete restrict,
  redeemed_at     timestamptz not null default now(),
  constraint redeem_redemptions_unique_user unique (redeem_code_id, user_id)
);
create index if not exists redeem_redemptions_user_idx
  on public.redeem_code_redemptions (user_id, redeemed_at desc);

-- -----------------------------------------------------------------------------
-- Daily check-ins (separate from tasks). UNIQUE(user_id, checkin_date) is
-- the duplicate guard; streak_day is computed by claim_daily_checkin (0003).
-- checkin_date is the user's local calendar date, supplied by the server.
-- -----------------------------------------------------------------------------
create table if not exists public.checkins (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users (id) on delete cascade,
  checkin_date    date not null,
  streak_day      integer not null,
  points_awarded  bigint not null default 0,
  ledger_entry_id uuid references public.points_ledger (id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint checkins_unique_day unique (user_id, checkin_date),
  constraint checkins_streak_positive check (streak_day > 0),
  constraint checkins_points_nonneg check (points_awarded >= 0)
);
create index if not exists checkins_user_date_idx
  on public.checkins (user_id, checkin_date desc);

-- -----------------------------------------------------------------------------
-- Attach updated_at triggers
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'settings', 'seasons', 'users', 'task_categories', 'tasks',
    'task_submissions', 'ad_providers', 'ad_placements', 'revenue_transactions',
    'reward_reserves', 'referrals', 'games', 'achievements', 'wallet_addresses',
    'announcements', 'support_tickets', 'fraud_reports', 'airdrop_snapshots',
    'redeem_codes'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end $$;
