-- Monetag returns as SECOND ad provider (new zone 12495556) alongside
-- AdsGram (primary). Rewards credit only from the Monetag server
-- postback on a valued event with our secret and
-- ymid=<userUuid>.<intentId> matching a pending ad intent.
-- The app additionally requires MONETAG_POSTBACK_SECRET in env before
-- anything can credit; admin can emergency-stop via is_active.

insert into public.ad_providers (slug, name, is_active, config)
values ('monetag', 'Monetag', true, '{"zone_id": "12495556"}'::jsonb)
on conflict (slug) do update set is_active = true, name = 'Monetag',
  config = public.ad_providers.config || '{"zone_id": "12495556"}'::jsonb;

insert into public.ad_placements (provider_id, slug, name, format, points_reward, cooldown_seconds, daily_cap, is_active)
select p.id, 'monetag-rewarded', 'Monetag rewarded', 'rewarded', 15, 60, 30, true
from public.ad_providers p where p.slug = 'monetag'
on conflict (slug) do update set is_active = true, format = 'rewarded',
  points_reward = 15, cooldown_seconds = 60, daily_cap = 30;
