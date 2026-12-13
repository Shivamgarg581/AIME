-- Telegram join tasks are verified server-side via getChatMember
-- (src/app/api/tasks/route.ts). They must NOT be manual/requires_proof:
-- complete_task() rejects manual tasks without an approved submission,
-- so a verified member would error instead of receiving points.
update public.tasks
set verification_mode = 'auto',
    requires_proof = false,
    external_url = 'https://t.me/aime_announcements',
    description = 'Join the official AIME announcements channel, then claim — membership is verified automatically.'
where slug = 'community-join-channel';

insert into public.tasks
  (slug, category_id, title, description, task_type, points_reward,
   external_url, verification_mode, requires_proof, frequency, sort_order,
   status, config)
select
  'community-join-group',
  category_id,
  'Join the AIME community group',
  'Join the official AIME community group, then claim — membership is verified automatically.',
  'community', 25,
  'https://t.me/aimecommunity',
  'auto', false, 'once', sort_order + 1,
  'active', '{"telegramChat": "@aimecommunity"}'::jsonb
from public.tasks
where slug = 'community-join-channel'
on conflict (slug) do update
set verification_mode = 'auto',
    requires_proof = false,
    external_url = excluded.external_url,
    config = excluded.config,
    status = 'active';
