-- Tap & Earn + launch dashboard (13 Dec 2026).
-- Server-authoritative tap state: energy, daily caps, rate anti-bot and
-- points are decided in submit_taps(); the client only reports tap counts.
-- Exchange tracker rows are owner-managed; seeded as honest not_started.
-- Service-role only (RLS on, anon/authenticated revoked), matching 0006-0008.

create table if not exists public.tap_state (
  user_id          uuid primary key references public.users(id) on delete cascade,
  energy           integer not null default 500 check (energy between 0 and 500),
  energy_updated_at timestamptz not null default now(),
  day              date not null default current_date,
  taps_today       integer not null default 0 check (taps_today >= 0),
  points_today     integer not null default 0 check (points_today >= 0),
  total_taps       bigint not null default 0 check (total_taps >= 0),
  flagged_batches  integer not null default 0 check (flagged_batches >= 0),
  last_batch_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.tap_batches (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users(id) on delete cascade,
  taps_reported   integer not null check (taps_reported > 0),
  taps_accepted   integer not null default 0 check (taps_accepted >= 0),
  points_awarded  integer not null default 0 check (points_awarded >= 0),
  rejected_reason text,
  idempotency_key text not null unique,
  created_at      timestamptz not null default now()
);
create index if not exists tap_batches_user_idx
  on public.tap_batches (user_id, created_at desc);

create table if not exists public.exchange_applications (
  slug        text primary key,
  name        text not null,
  kind        text not null check (kind in ('explorer','dex','dex_aggregator','listing','cex')),
  status      text not null default 'not_started' check (status in (
                'not_started','researching','ready_to_apply','applied',
                'in_review','listed','rejected','blocked')),
  requirement text,
  notes       text check (notes is null or char_length(notes) <= 1000),
  url         text check (url is null or char_length(url) <= 2048),
  updated_by  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

insert into public.exchange_applications (slug, name, kind, status, requirement) values
  ('solscan','Solscan','explorer','listed','Mint metadata readable on mainnet'),
  ('solana-explorer','Solana Explorer','explorer','listed','Mint live on mainnet'),
  ('dexscreener','DEX Screener','dex_aggregator','blocked','Needs a live DEX pool with liquidity'),
  ('geckoterminal','GeckoTerminal','dex_aggregator','blocked','Needs a live DEX pool with liquidity'),
  ('birdeye','Birdeye','dex_aggregator','blocked','Needs a live DEX pool'),
  ('jupiter','Jupiter','dex_aggregator','blocked','Needs routable liquidity pool'),
  ('raydium','Raydium','dex','blocked','CPMM pool ~0.19 SOL + liquidity; owner approval + funding'),
  ('meteora','Meteora','dex','blocked','Pool + liquidity; owner approval + funding'),
  ('orca','Orca','dex','blocked','Whirlpool + liquidity; owner approval + funding'),
  ('coinmarketcap','CoinMarketCap','listing','not_started','Trading venue, volume, application review'),
  ('coingecko','CoinGecko','listing','not_started','Trading venue + volume, application review'),
  ('gate','Gate','cex','not_started','Listing review, liquidity/volume, legal/KYC'),
  ('mexc','MEXC','cex','not_started','Listing review and fees; owner approval'),
  ('bitget','Bitget','cex','not_started','Listing review, traction'),
  ('kucoin','KuCoin','cex','not_started','Listing review, traction'),
  ('bybit','Bybit','cex','not_started','Listing review, major traction'),
  ('okx','OKX','cex','not_started','Listing review, major traction'),
  ('binance','Binance','cex','not_started','Listing review, major traction')
on conflict (slug) do nothing;

-- submit_taps: validate + credit one tap batch atomically.
-- Rules mirror src/lib/tap.ts: energy 500 max, +1 per 3s, 1 tap = 1 energy,
-- 10 taps = 1 point, daily cap 2000 taps / 200 points (UTC day),
-- batch max 100 taps, rate cap 30 burst + 12/sec since last batch.
-- Rate-abuse batches are recorded rejected with 0 points and flagged.
create or replace function public.submit_taps(
  p_user_id uuid,
  p_taps integer,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.users%rowtype;
  v_state public.tap_state%rowtype;
  v_existing public.tap_batches%rowtype;
  v_now timestamptz := now();
  v_energy integer;
  v_elapsed_ms numeric;
  v_max_allowed integer;
  v_accepted integer := 0;
  v_points integer := 0;
  v_reason text;
begin
  if p_taps is null or p_taps <= 0 or p_taps > 100 then
    raise exception 'submit_taps: taps must be 1-100';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'submit_taps: idempotency_key is required';
  end if;

  select * into v_user from public.users where id = p_user_id for update;
  if not found then raise exception 'submit_taps: user % not found', p_user_id; end if;
  if v_user.status <> 'active' then raise exception 'submit_taps: user is not active'; end if;

  -- Idempotent replay returns the original outcome, never double-credits.
  select * into v_existing from public.tap_batches
   where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.user_id <> p_user_id then
      raise exception 'submit_taps: idempotency_key already used' using errcode = '23505';
    end if;
    select * into v_state from public.tap_state where user_id = p_user_id;
    return jsonb_build_object(
      'accepted', v_existing.taps_accepted, 'points', v_existing.points_awarded,
      'rejected_reason', v_existing.rejected_reason, 'replayed', true,
      'energy', coalesce(v_state.energy, 500), 'taps_today', coalesce(v_state.taps_today, 0),
      'points_today', coalesce(v_state.points_today, 0));
  end if;

  insert into public.tap_state (user_id) values (p_user_id)
  on conflict (user_id) do nothing;
  select * into v_state from public.tap_state where user_id = p_user_id for update;

  -- UTC day reset
  if v_state.day < (v_now at time zone 'utc')::date then
    v_state.day := (v_now at time zone 'utc')::date;
    v_state.taps_today := 0;
    v_state.points_today := 0;
  end if;

  -- Energy regeneration: +1 per 3 seconds, cap 500
  v_energy := least(500, v_state.energy +
    floor(extract(epoch from (v_now - v_state.energy_updated_at)) / 3)::integer);
  v_energy := greatest(0, v_energy);

  -- Anti-bot rate cap: 30 burst + 12 taps/sec since last batch
  if v_state.last_batch_at is null then
    v_max_allowed := 100;
  else
    v_elapsed_ms := extract(epoch from (v_now - v_state.last_batch_at)) * 1000;
    v_max_allowed := 30 + floor(greatest(0, v_elapsed_ms) / 1000 * 12)::integer;
  end if;

  if p_taps > v_max_allowed then
    v_reason := 'tap_rate_too_fast';
    v_state.flagged_batches := v_state.flagged_batches + 1;
  else
    v_accepted := greatest(0, least(p_taps, v_energy, 2000 - v_state.taps_today));
    v_points := greatest(0, least(
      floor((v_state.taps_today + v_accepted) / 10) - floor(v_state.taps_today / 10),
      200 - v_state.points_today));
    if v_accepted = 0 then
      v_reason := case when v_energy = 0 then 'out_of_energy' else 'daily_cap_reached' end;
    end if;
  end if;

  insert into public.tap_batches
    (user_id, taps_reported, taps_accepted, points_awarded, rejected_reason, idempotency_key)
  values (p_user_id, p_taps, v_accepted, v_points, v_reason, p_idempotency_key);

  update public.tap_state set
    energy = v_energy - v_accepted,
    energy_updated_at = v_now,
    day = v_state.day,
    taps_today = v_state.taps_today + v_accepted,
    points_today = v_state.points_today + v_points,
    total_taps = v_state.total_taps + v_accepted,
    flagged_batches = v_state.flagged_batches,
    last_batch_at = v_now,
    updated_at = v_now
  where user_id = p_user_id
  returning * into v_state;

  if v_points > 0 then
    perform public.credit_points(
      p_user_id, v_points, 'Tap & Earn', 'game', 'tap-earn',
      'tap:' || p_idempotency_key, 'verified', null,
      jsonb_build_object('taps_accepted', v_accepted));
  end if;

  return jsonb_build_object(
    'accepted', v_accepted, 'points', v_points, 'rejected_reason', v_reason,
    'replayed', false, 'energy', v_state.energy,
    'taps_today', v_state.taps_today, 'points_today', v_state.points_today,
    'total_taps', v_state.total_taps, 'flagged_batches', v_state.flagged_batches);
end;
$$;

alter table public.tap_state enable row level security;
alter table public.tap_batches enable row level security;
alter table public.exchange_applications enable row level security;
revoke all on public.tap_state from anon, authenticated;
revoke all on public.tap_batches from anon, authenticated;
revoke all on public.exchange_applications from anon, authenticated;
revoke all on function public.submit_taps(uuid, integer, text) from anon, authenticated;
-- Service role only, via /api/tap and /api/admin/launch.
