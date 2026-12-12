-- =============================================================================
-- AIME Platform — 0006: advertiser campaigns + developer API keys/webhooks
-- Apply after 0004 (independent of 0005). Backs the designer Advertiser & Developer Portal:
--   * Public campaign submissions land as 'pending_review' (no task is
--     created and no points are promised until an admin approves).
--   * Admin approval creates/links a sponsored task (tasks.config.sponsor).
--   * Developer keys are stored ONLY as SHA-256 hashes; the raw key is
--     shown once at creation. Webhook secrets likewise hashed at rest is
--     not possible for signing, so the signing secret is stored server-side
--     only and never returned after creation.
-- RLS enabled with no client policies: service-role server access only,
-- same model as 0002.
-- =============================================================================

create table if not exists public.advertiser_campaigns (
  id                uuid primary key default gen_random_uuid(),
  owner_user_id     uuid references public.users (id) on delete set null,
  contact_email     text not null,
  company_name      text,
  name              text not null,
  description       text,
  destination_url   text,
  budget_minor      bigint not null default 0,
  spend_minor       bigint not null default 0,
  currency          char(3) not null default 'USD',
  points_reward     bigint not null default 0,
  completions_cap   integer,
  status            text not null default 'pending_review',
  task_id           uuid references public.tasks (id) on delete set null,
  review_note       text,
  reviewed_by       uuid references public.users (id) on delete set null,
  reviewed_at       timestamptz,
  config            jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint advertiser_campaigns_status check
    (status in ('pending_review', 'active', 'paused', 'rejected', 'completed')),
  constraint advertiser_campaigns_budget_nonneg check (budget_minor >= 0),
  constraint advertiser_campaigns_spend_nonneg check (spend_minor >= 0),
  constraint advertiser_campaigns_points_nonneg check (points_reward >= 0),
  constraint advertiser_campaigns_currency_iso check (currency ~ '^[A-Z]{3}$')
);
create index if not exists advertiser_campaigns_status_idx
  on public.advertiser_campaigns (status, created_at desc);

create table if not exists public.developer_api_keys (
  id            uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.users (id) on delete cascade,
  name          text not null default 'Default key',
  key_prefix    text not null,
  key_hash      text not null unique,
  status        text not null default 'active',
  last_used_at  timestamptz,
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz,
  constraint developer_api_keys_status check (status in ('active', 'revoked'))
);
create index if not exists developer_api_keys_owner_idx
  on public.developer_api_keys (owner_user_id, created_at desc);

create table if not exists public.developer_webhooks (
  id              uuid primary key default gen_random_uuid(),
  owner_user_id   uuid not null references public.users (id) on delete cascade,
  url             text not null,
  signing_secret  text not null,
  status          text not null default 'active',
  last_status     integer,
  last_tested_at  timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint developer_webhooks_status check (status in ('active', 'disabled'))
);
create index if not exists developer_webhooks_owner_idx
  on public.developer_webhooks (owner_user_id, created_at desc);

alter table public.advertiser_campaigns enable row level security;
alter table public.developer_api_keys enable row level security;
alter table public.developer_webhooks enable row level security;
revoke all on public.advertiser_campaigns from anon, authenticated;
revoke all on public.developer_api_keys from anon, authenticated;
revoke all on public.developer_webhooks from anon, authenticated;
