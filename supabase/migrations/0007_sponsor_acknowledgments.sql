-- Optional sponsor acknowledgments from the public /sponsor page.
-- A row is shown publicly ONLY when consent_to_publish = true AND
-- approved = true (owner moderates in the database). No fake sponsors:
-- rows come only from real form submissions. Sponsorship gives no
-- ownership, control, or investment rights (see /sponsor terms).
create table if not exists public.sponsor_acknowledgments (
  id                 uuid primary key default gen_random_uuid(),
  display_name       text not null check (char_length(display_name) between 1 and 60),
  message            text check (message is null or char_length(message) <= 280),
  consent_to_publish boolean not null default false,
  approved           boolean not null default false,
  created_at         timestamptz not null default now()
);
create index if not exists sponsor_acknowledgments_public_idx
  on public.sponsor_acknowledgments (approved, consent_to_publish, created_at desc);

alter table public.sponsor_acknowledgments enable row level security;
revoke all on public.sponsor_acknowledgments from anon, authenticated;
-- Access is server-side only via the service role (API route), matching
-- the advertiser/developer tables in 0006.
