-- Diagnostic log for ad-provider server postbacks (Monetag first).
-- One row per postback attempt, including rejected ones, so missing
-- rewards can be distinguished: no rows = provider never called us;
-- bad_secret = secret mismatch; non_valued = unpaid event; credited =
-- points path reached. NEVER store secrets or full ymid (ymid_prefix is
-- only the first 13 chars, enough to correlate with a user id prefix).
create table if not exists public.postback_attempts (
  id bigint generated always as identity primary key,
  provider text not null,
  event_type text,
  reward_event_type text,
  zone_id text,
  ymid_prefix text,
  result_code text not null,
  created_at timestamptz not null default now()
);

create index if not exists postback_attempts_created_at_idx
  on public.postback_attempts (created_at desc);
create index if not exists postback_attempts_provider_result_idx
  on public.postback_attempts (provider, result_code);

alter table public.postback_attempts enable row level security;
-- No policies: server-only via service_role (same model as other tables).
revoke all on public.postback_attempts from anon, authenticated;
grant select, insert on public.postback_attempts to service_role;
grant usage, select on sequence public.postback_attempts_id_seq to service_role;
