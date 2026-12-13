-- AIME AI Marketing Manager MVP (admin dashboard /admin/marketing).
-- Account registry, content drafts with owner-approval workflow, content
-- calendar, manual metrics, and an emergency-stop switch.
-- Honest-data rules: rows exist only when the owner creates them; metrics
-- are entered manually (source='manual') until a real platform API is
-- connected. No fake followers/engagement is ever seeded.
-- Access is server-side only via the service role (admin API routes),
-- matching 0006/0007. RLS on + anon/authenticated revoked.

create table if not exists public.social_accounts (
  id              uuid primary key default gen_random_uuid(),
  platform        text not null check (platform in (
                    'telegram_channel','telegram_group','instagram','x','youtube',
                    'facebook','whatsapp_channel','discord','reddit','threads',
                    'linkedin','medium','github','bluesky','tiktok','other')),
  username        text not null check (char_length(username) between 1 and 80),
  display_name    text check (display_name is null or char_length(display_name) <= 120),
  url             text check (url is null or char_length(url) <= 2048),
  status          text not null default 'planned' check (status in (
                    'planned','created','connected','paused')),
  followers_count integer not null default 0 check (followers_count >= 0),
  notes           text check (notes is null or char_length(notes) <= 1000),
  created_by      uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (platform, username)
);
create index if not exists social_accounts_status_idx
  on public.social_accounts (status, platform);

create table if not exists public.content_drafts (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid references public.social_accounts(id) on delete set null,
  platform      text not null check (platform in (
                  'telegram_channel','telegram_group','instagram','x','youtube',
                  'facebook','whatsapp_channel','discord','reddit','threads',
                  'linkedin','medium','github','bluesky','tiktok','other')),
  topic         text not null default 'custom' check (char_length(topic) <= 60),
  title         text not null check (char_length(title) between 1 and 200),
  body          text not null check (char_length(body) between 1 and 10000),
  hashtags      text[] not null default '{}',
  status        text not null default 'draft' check (status in (
                  'draft','approved','scheduled','published','archived')),
  scheduled_for timestamptz,
  published_at  timestamptz,
  published_url text check (published_url is null or char_length(published_url) <= 2048),
  created_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists content_drafts_status_idx
  on public.content_drafts (status, scheduled_for, created_at desc);

create table if not exists public.content_schedule (
  id            uuid primary key default gen_random_uuid(),
  draft_id      uuid not null references public.content_drafts(id) on delete cascade,
  platform      text not null,
  scheduled_for timestamptz not null,
  status        text not null default 'pending' check (status in (
                  'pending','done','cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists content_schedule_time_idx
  on public.content_schedule (status, scheduled_for);

create table if not exists public.marketing_metrics (
  id              uuid primary key default gen_random_uuid(),
  account_id      uuid not null references public.social_accounts(id) on delete cascade,
  metric_date     date not null default current_date,
  followers       integer not null default 0 check (followers >= 0),
  posts_published integer not null default 0 check (posts_published >= 0),
  engagement      integer not null default 0 check (engagement >= 0),
  clicks          integer not null default 0 check (clicks >= 0),
  source          text not null default 'manual' check (source in ('manual','api')),
  created_at      timestamptz not null default now(),
  unique (account_id, metric_date)
);
create index if not exists marketing_metrics_date_idx
  on public.marketing_metrics (metric_date desc);

-- Singleton settings row: emergency stop halts scheduling/publishing
-- transitions in the API until the owner turns it off.
create table if not exists public.marketing_settings (
  id             integer primary key check (id = 1),
  emergency_stop boolean not null default false,
  updated_by     uuid,
  updated_at     timestamptz not null default now()
);
insert into public.marketing_settings (id, emergency_stop)
values (1, false)
on conflict (id) do nothing;

alter table public.social_accounts   enable row level security;
alter table public.content_drafts    enable row level security;
alter table public.content_schedule  enable row level security;
alter table public.marketing_metrics enable row level security;
alter table public.marketing_settings enable row level security;

revoke all on public.social_accounts    from anon, authenticated;
revoke all on public.content_drafts     from anon, authenticated;
revoke all on public.content_schedule   from anon, authenticated;
revoke all on public.marketing_metrics  from anon, authenticated;
revoke all on public.marketing_settings from anon, authenticated;
-- Service role only, via /api/admin/marketing/* (requireAdmin).
