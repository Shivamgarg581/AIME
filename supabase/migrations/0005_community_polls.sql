-- =============================================================================
-- AIME Platform — 0006: community governance polls (Group C designer UI)
-- One active poll at a time is enforced in the API (latest active row).
-- Votes are one per user per poll (unique constraint); changing a vote
-- updates the existing row. No fake votes are seeded — counts start at 0.
-- Apply after 0004.
-- =============================================================================

create table if not exists public.community_polls (
  id          uuid primary key default gen_random_uuid(),
  question    text not null,
  options     jsonb not null, -- array of option labels, e.g. ["Cyber Runner (Arcade)", ...]
  is_active   boolean not null default true,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint community_polls_options_array check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6)
);

create table if not exists public.community_poll_votes (
  poll_id      uuid not null references public.community_polls (id) on delete cascade,
  user_id      uuid not null references public.users (id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (poll_id, user_id)
);
create index if not exists community_poll_votes_poll_idx
  on public.community_poll_votes (poll_id, option_index);

-- Service-role only (API routes); no anon/authenticated policies.
alter table public.community_polls enable row level security;
alter table public.community_poll_votes enable row level security;

drop trigger if exists community_polls_set_updated_at on public.community_polls;
create trigger community_polls_set_updated_at
  before update on public.community_polls
  for each row execute function public.set_updated_at();
drop trigger if exists community_poll_votes_set_updated_at on public.community_poll_votes;
create trigger community_poll_votes_set_updated_at
  before update on public.community_poll_votes
  for each row execute function public.set_updated_at();

-- Initial real poll matching the designer question; options are real catalog
-- games. Zero votes — percentages appear only from actual votes.
insert into public.community_polls (question, options)
select 'Which Arcade Game Should Host Next Week’s Cup?',
       '["Cyber Runner (Arcade)", "Memory Match (Puzzle)"]'::jsonb
where not exists (select 1 from public.community_polls);
