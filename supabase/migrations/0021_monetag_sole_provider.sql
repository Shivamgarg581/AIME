-- Monetag (zone 12495556) becomes the SOLE ad provider; AdsGram removed
-- from active code. Deactivate its provider + placements (history rows,
-- balances and ad_events preserved). Ensure Monetag provider/placement
-- active: rewarded interstitial/popup/in-app, 15 PTS, 60s cooldown, 30/day.
-- Credit still requires MONETAG_POSTBACK_SECRET env + valued postback
-- matched to a pending ad intent; admin can emergency-stop via is_active.

update public.ad_placements set is_active = false
where provider_id in (select id from public.ad_providers where slug = 'adsgram');
update public.ad_providers set is_active = false where slug = 'adsgram';

insert into public.ad_providers (slug, name, is_active, config)
values ('monetag', 'Monetag', true, '{"zone_id": "12495556"}'::jsonb)
on conflict (slug) do update set is_active = true, name = 'Monetag',
  config = public.ad_providers.config || '{"zone_id": "12495556"}'::jsonb;

insert into public.ad_placements (provider_id, slug, name, format, points_reward, cooldown_seconds, daily_cap, is_active)
select p.id, 'monetag-rewarded', 'Monetag rewarded', 'rewarded', 15, 60, 30, true
from public.ad_providers p where p.slug = 'monetag'
on conflict (slug) do update set is_active = true, format = 'rewarded',
  points_reward = 15, cooldown_seconds = 60, daily_cap = 30;
