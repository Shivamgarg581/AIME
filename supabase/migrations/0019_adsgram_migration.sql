-- AdsGram migration: Monetag discontinued (history preserved), AdsGram
-- becomes the primary provider. Pending ad intents make the AdsGram
-- Reward URL callback (GET userid only, no event id/signature) safe:
-- a callback credits only by atomically consuming one pending intent
-- created by the authenticated client just before showing the ad.

create table if not exists public.ad_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  placement_key text not null,
  format text not null check (format in ('reward', 'task')),
  status text not null default 'pending' check (status in ('pending', 'consumed', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  consumed_at timestamptz
);
create index if not exists ad_intents_user_status_idx
  on public.ad_intents (user_id, status, created_at);
alter table public.ad_intents enable row level security;
revoke all on public.ad_intents from anon, authenticated;
grant select, insert, update on public.ad_intents to service_role;

-- Disable Monetag everywhere in DB (rows/history/balances preserved).
update public.ad_providers set is_active = false where slug = 'monetag';
update public.ad_placements set is_active = false
  where provider_id in (select id from public.ad_providers where slug = 'monetag');

-- AdsGram provider + placements. Activated here; the app still requires
-- block IDs + postback secret in env before anything can credit, and
-- admin can emergency-stop by deactivating provider/placements.
insert into public.ad_providers (slug, name, is_active, config)
values ('adsgram', 'AdsGram', true, '{"platform_id": "61298"}'::jsonb)
on conflict (slug) do update set is_active = true, name = 'AdsGram',
  config = public.ad_providers.config || '{"platform_id": "61298"}'::jsonb;

insert into public.ad_placements (provider_id, slug, name, format, points_reward, cooldown_seconds, daily_cap, is_active)
select p.id, 'adsgram-rewarded', 'AdsGram rewarded', 'rewarded', 15, 60, 30, true
from public.ad_providers p where p.slug = 'adsgram'
on conflict (slug) do update set is_active = true, format = 'rewarded';
