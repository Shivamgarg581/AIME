-- =============================================================================
-- AIME Platform — 0003: RPCs, append-only enforcement, audit triggers
-- Apply after 0002_rls.sql.
--
-- Every function here is SECURITY DEFINER with a pinned search_path and is
-- executable by service_role ONLY (revoked from public/anon/authenticated
-- at the bottom). The app server validates Telegram auth, then calls these
-- with the service-role key. Clients never call them directly, so a user
-- cannot credit themselves points by crafting a request.
--
-- Common guarantees:
--   * Idempotency: repeating a call with the same key/event returns the
--     original row and does not credit twice.
--   * The user row is locked (SELECT ... FOR UPDATE) before any balance
--     change, so concurrent credits/debits for one user serialise.
--   * A balance can never go negative; attempts raise an exception and the
--     whole transaction rolls back.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Internal helpers
-- -----------------------------------------------------------------------------
create or replace function public.current_active_season_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.seasons
  where status = 'active'
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  order by starts_at desc nulls last
  limit 1;
$$;

-- Actor for audit rows: the server may set aime.actor_user_id (and
-- aime.actor_type) per transaction, e.g.
--   select set_config('aime.actor_user_id', '<uuid>', true);
create or replace function public.audit_actor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select nullif(current_setting('aime.actor_user_id', true), '')::uuid;
$$;

-- -----------------------------------------------------------------------------
-- credit_points: the ONLY way points enter or leave a balance.
--   p_amount > 0 credit, < 0 debit. p_status 'verified' moves
--   points_balance; 'pending' moves pending_points until
--   set_ledger_entry_status verifies/reverses it.
--   Replaying the same p_idempotency_key returns the original entry
--   (and raises if the key was used for a different user/amount).
-- -----------------------------------------------------------------------------
create or replace function public.credit_points(
  p_user_id         uuid,
  p_amount          bigint,
  p_reason          text,
  p_source_type     text,
  p_source_id       text default null,
  p_idempotency_key text default null,
  p_status          public.ledger_status default 'verified',
  p_season_id       uuid default null,
  p_metadata        jsonb default '{}'::jsonb
)
returns public.points_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user     public.users%rowtype;
  v_existing public.points_ledger%rowtype;
  v_entry    public.points_ledger%rowtype;
  v_balance  bigint;
  v_pending  bigint;
begin
  if p_amount is null or p_amount = 0 then
    raise exception 'credit_points: amount must be non-zero';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'credit_points: idempotency_key is required';
  end if;
  if p_status = 'reversed' then
    raise exception 'credit_points: cannot create an entry already reversed';
  end if;

  -- Lock the user row: serialises all balance changes for this user.
  select * into v_user from public.users where id = p_user_id for update;
  if not found then
    raise exception 'credit_points: user % not found', p_user_id;
  end if;

  -- Idempotent replay?
  select * into v_existing
  from public.points_ledger
  where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.user_id <> p_user_id or v_existing.amount_points <> p_amount then
      raise exception 'credit_points: idempotency_key % already used for a different credit',
        p_idempotency_key using errcode = '23505';
    end if;
    return v_existing;
  end if;

  if p_amount > 0 and v_user.status <> 'active' then
    raise exception 'credit_points: user % is not active (status %)', p_user_id, v_user.status;
  end if;

  v_balance := v_user.points_balance;
  v_pending := v_user.pending_points;
  if p_status = 'verified' then
    v_balance := v_balance + p_amount;
    if v_balance < 0 then
      raise exception 'credit_points: insufficient balance for user %', p_user_id;
    end if;
  else  -- pending
    v_pending := v_pending + p_amount;
    if v_pending < 0 then
      raise exception 'credit_points: insufficient pending points for user %', p_user_id;
    end if;
  end if;

  begin
    insert into public.points_ledger (
      user_id, amount_points, balance_after, reason, source_type, source_id,
      idempotency_key, status, season_id, metadata
    ) values (
      p_user_id, p_amount, v_balance, p_reason, p_source_type, p_source_id,
      p_idempotency_key, p_status,
      coalesce(p_season_id, public.current_active_season_id()),
      coalesce(p_metadata, '{}'::jsonb)
    )
    returning * into v_entry;
  exception when unique_violation then
    -- A concurrent transaction with the same key (different user, so not
    -- serialised by our row lock) committed first. Return/validate theirs.
    select * into v_existing
    from public.points_ledger
    where idempotency_key = p_idempotency_key;
    if v_existing.user_id <> p_user_id or v_existing.amount_points <> p_amount then
      raise exception 'credit_points: idempotency_key % already used for a different credit',
        p_idempotency_key using errcode = '23505';
    end if;
    return v_existing;
  end;

  update public.users
  set points_balance = v_balance,
      pending_points = v_pending
  where id = p_user_id;

  return v_entry;
end;
$$;

-- -----------------------------------------------------------------------------
-- set_ledger_entry_status: the only legal mutation of a ledger row.
--   pending  -> verified  (pending_points -> points_balance)
--   pending  -> reversed  (pending_points released)
--   verified -> reversed  (points_balance debited; fails if already spent)
-- Same-status calls are idempotent no-ops. Sets the transaction-local GUC
-- that the append-only trigger (below) requires.
-- -----------------------------------------------------------------------------
create or replace function public.set_ledger_entry_status(
  p_entry_id   uuid,
  p_new_status public.ledger_status
)
returns public.points_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_user    public.users%rowtype;
  v_entry   public.points_ledger%rowtype;
  v_balance bigint;
  v_pending bigint;
begin
  select user_id into v_user_id from public.points_ledger where id = p_entry_id;
  if not found then
    raise exception 'set_ledger_entry_status: entry % not found', p_entry_id;
  end if;

  -- Same lock order as credit_points (user row first) to avoid deadlocks.
  select * into v_user from public.users where id = v_user_id for update;
  select * into v_entry from public.points_ledger where id = p_entry_id for update;

  if v_entry.status = p_new_status then
    return v_entry;
  end if;
  if not ((v_entry.status = 'pending'  and p_new_status in ('verified', 'reversed'))
       or (v_entry.status = 'verified' and p_new_status = 'reversed')) then
    raise exception 'set_ledger_entry_status: illegal transition % -> %',
      v_entry.status, p_new_status;
  end if;

  v_balance := v_user.points_balance;
  v_pending := v_user.pending_points;

  if v_entry.status = 'pending' and p_new_status = 'verified' then
    v_pending := v_pending - v_entry.amount_points;
    v_balance := v_balance + v_entry.amount_points;
  elsif v_entry.status = 'pending' and p_new_status = 'reversed' then
    v_pending := v_pending - v_entry.amount_points;
  elsif v_entry.status = 'verified' and p_new_status = 'reversed' then
    v_balance := v_balance - v_entry.amount_points;
  end if;

  if v_balance < 0 or v_pending < 0 then
    raise exception 'set_ledger_entry_status: transition would make a balance negative for user %',
      v_user_id;
  end if;

  perform set_config('aime.allow_ledger_transition', 'on', true);

  update public.users
  set points_balance = v_balance, pending_points = v_pending
  where id = v_user_id;

  update public.points_ledger
  set status = p_new_status,
      balance_after = v_balance,
      status_changed_at = now()
  where id = p_entry_id
  returning * into v_entry;

  insert into public.audit_logs (actor_user_id, actor_type, action, entity_type, entity_id, metadata)
  values (public.audit_actor_id(), 'service', 'ledger_status_transition',
          'points_ledger', p_entry_id::text,
          jsonb_build_object('new_status', p_new_status, 'amount_points', v_entry.amount_points));

  return v_entry;
end;
$$;

-- -----------------------------------------------------------------------------
-- Append-only enforcement.
-- points_ledger: DELETE always blocked; UPDATE blocked unless it is a legal
-- status transition performed by set_ledger_entry_status (GUC set), and even
-- then amount/user/key/etc. must be unchanged. This binds service_role too —
-- triggers are not bypassed by RLS bypass.
-- audit_logs: UPDATE/DELETE always blocked.
-- -----------------------------------------------------------------------------
create or replace function public.enforce_points_ledger_append_only()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'points_ledger is append-only: DELETE is forbidden';
  end if;

  if coalesce(current_setting('aime.allow_ledger_transition', true), '') <> 'on' then
    raise exception 'points_ledger is append-only: use set_ledger_entry_status()';
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.amount_points is distinct from old.amount_points
     or new.reason is distinct from old.reason
     or new.source_type is distinct from old.source_type
     or new.source_id is distinct from old.source_id
     or new.idempotency_key is distinct from old.idempotency_key
     or new.season_id is distinct from old.season_id
     or new.reverses_entry_id is distinct from old.reverses_entry_id
     or new.metadata is distinct from old.metadata
     or new.created_at is distinct from old.created_at then
    raise exception 'points_ledger is append-only: only status may change';
  end if;

  if not ((old.status = 'pending'  and new.status in ('verified', 'reversed'))
       or (old.status = 'verified' and new.status = 'reversed')) then
    raise exception 'points_ledger: illegal status transition % -> %', old.status, new.status;
  end if;

  return new;
end;
$$;

drop trigger if exists points_ledger_append_only on public.points_ledger;
create trigger points_ledger_append_only
  before update or delete on public.points_ledger
  for each row execute function public.enforce_points_ledger_append_only();

create or replace function public.forbid_row_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception '% is append-only: % is forbidden', tg_table_name, tg_op;
end;
$$;

drop trigger if exists audit_logs_append_only on public.audit_logs;
create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function public.forbid_row_mutation();

-- -----------------------------------------------------------------------------
-- Generic audit trigger helper. Attach to config/content tables; writes
-- before/after jsonb with the actor from aime.actor_user_id when set.
-- Deliberately NOT attached to high-volume or secret-bearing tables
-- (points_ledger and revenue get explicit audit rows in their RPCs;
-- redeem_codes would leak code_hash into audit jsonb).
-- -----------------------------------------------------------------------------
create or replace function public.audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_after  jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row    jsonb := coalesce(v_after, v_before);
begin
  insert into public.audit_logs (
    actor_user_id, actor_type, action, entity_type, entity_id, before_data, after_data
  ) values (
    public.audit_actor_id(),
    coalesce(nullif(current_setting('aime.actor_type', true), ''), 'service'),
    lower(tg_op), tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'key', v_row ->> 'user_id'),
    v_before, v_after
  );
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  -- Full audit (insert/update/delete) for security-sensitive config.
  foreach t in array array['settings', 'admin_roles'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.audit_trigger()',
      t || '_audit', t);
  end loop;
  -- Change audit for catalogue content.
  foreach t in array array['tasks', 'games', 'achievements', 'announcements', 'seasons'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format(
      'create trigger %I after update or delete on public.%I
         for each row execute function public.audit_trigger()',
      t || '_audit', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- record_settled_revenue: record money that has ACTUALLY settled from a
-- provider and split it across buckets by the CURRENT settings
-- 'allocation_bps'. The split is snapshotted in revenue_allocations with
-- the bps used, and the reward_reserve part increments reward_reserves.
--
-- Rounding: largest-remainder on integer minor units, so the parts always
-- sum EXACTLY to p_amount_minor (no paise created or lost). Ties break by
-- bucket order: reward_reserve, operations, growth, treasury.
--
-- Idempotent on (p_provider_id, p_provider_reference): replaying a settled
-- reference returns the original transaction without re-allocating. If a
-- 'pending' row exists for the reference it is settled in place, with
-- p_amount_minor as the final settled amount.
-- -----------------------------------------------------------------------------
create or replace function public.record_settled_revenue(
  p_provider_id        uuid,
  p_provider_reference text,
  p_amount_minor       bigint,
  p_currency           text,
  p_occurred_at        timestamptz default now(),
  p_metadata           jsonb default '{}'::jsonb
)
returns public.revenue_transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_txn      public.revenue_transactions%rowtype;
  v_bps      jsonb;
  v_bps_sum  integer;
  v_reserve  bigint;
begin
  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'record_settled_revenue: amount_minor must be positive';
  end if;
  if v_currency !~ '^[A-Z]{3}$' then
    raise exception 'record_settled_revenue: currency must be a 3-letter ISO code';
  end if;

  -- Existing row for this provider reference?
  if p_provider_reference is not null then
    select * into v_txn
    from public.revenue_transactions
    where provider_id is not distinct from p_provider_id
      and provider_reference = p_provider_reference
    for update;
    if found then
      if v_txn.status = 'settled' then
        return v_txn;  -- replay: already allocated, do not double-count
      elsif v_txn.status = 'pending' then
        update public.revenue_transactions
        set amount_minor = p_amount_minor,
            currency = v_currency,
            status = 'settled',
            settled_at = now(),
            occurred_at = coalesce(p_occurred_at, occurred_at),
            metadata = metadata || coalesce(p_metadata, '{}'::jsonb)
        where id = v_txn.id
        returning * into v_txn;
      else
        raise exception 'record_settled_revenue: reference % is % and cannot be settled',
          p_provider_reference, v_txn.status;
      end if;
    end if;
  end if;

  if v_txn.id is null then
    begin
      insert into public.revenue_transactions (
        provider_id, provider_reference, amount_minor, currency, status,
        occurred_at, settled_at, metadata
      ) values (
        p_provider_id, p_provider_reference, p_amount_minor, v_currency,
        'settled', coalesce(p_occurred_at, now()), now(),
        coalesce(p_metadata, '{}'::jsonb)
      )
      returning * into v_txn;
    exception when unique_violation then
      -- Concurrent settlement of the same reference won; return theirs.
      select * into v_txn
      from public.revenue_transactions
      where provider_id is not distinct from p_provider_id
        and provider_reference = p_provider_reference;
      return v_txn;
    end;
  end if;

  -- Defensive: never allocate twice for one transaction.
  if exists (select 1 from public.revenue_allocations
             where revenue_transaction_id = v_txn.id) then
    return v_txn;
  end if;

  -- Current allocation settings (share-locked so a concurrent settings
  -- change cannot produce a half-old/half-new split, while parallel
  -- settlements still proceed).
  select value into v_bps from public.settings
  where key = 'allocation_bps' for share;
  if v_bps is null then
    raise exception 'record_settled_revenue: settings.allocation_bps is not configured';
  end if;

  select coalesce(sum((v_bps ->> b.bucket)::integer), 0) into v_bps_sum
  from (values ('reward_reserve'), ('operations'), ('growth'), ('treasury')) as b(bucket);
  if v_bps_sum <> 10000
     or not (v_bps ?& array['reward_reserve', 'operations', 'growth', 'treasury'])
     or exists (
       select 1
       from (values ('reward_reserve'), ('operations'), ('growth'), ('treasury')) as b(bucket)
       where (v_bps ->> b.bucket)::integer not between 0 and 10000
     ) then
    raise exception 'record_settled_revenue: allocation_bps must define all four buckets, each 0..10000, summing to 10000 (got %)',
      v_bps;
  end if;

  -- Largest-remainder split in exact integer arithmetic (numeric avoids
  -- bigint overflow on amount*bps).
  insert into public.revenue_allocations (
    revenue_transaction_id, bucket, bps, amount_minor, currency
  )
  with buckets as (
    select b.bucket::public.allocation_bucket as bucket,
           b.ord,
           (v_bps ->> b.bucket)::integer as bps
    from (values ('reward_reserve', 1), ('operations', 2),
                 ('growth', 3), ('treasury', 4)) as b(bucket, ord)
  ),
  calc as (
    select bucket, ord, bps,
           floor(p_amount_minor::numeric * bps / 10000)::bigint as base,
           (p_amount_minor::numeric * bps)
             - floor(p_amount_minor::numeric * bps / 10000) * 10000 as remainder_num
    from buckets
  ),
  ranked as (
    select *,
           row_number() over (order by remainder_num desc, ord) as rn,
           p_amount_minor - sum(base) over () as leftover
    from calc
  )
  select v_txn.id, bucket, bps,
         base + case when rn <= leftover then 1 else 0 end,
         v_currency
  from ranked;

  -- Increment the reward reserve by its allocated part.
  select amount_minor into v_reserve
  from public.revenue_allocations
  where revenue_transaction_id = v_txn.id and bucket = 'reward_reserve';

  insert into public.reward_reserves (currency, balance_minor, total_allocated_minor)
  values (v_currency, v_reserve, v_reserve)
  on conflict (currency) do update
    set balance_minor = public.reward_reserves.balance_minor + excluded.balance_minor,
        total_allocated_minor = public.reward_reserves.total_allocated_minor
                                + excluded.total_allocated_minor,
        updated_at = now();

  insert into public.audit_logs (actor_user_id, actor_type, action, entity_type, entity_id, metadata)
  values (public.audit_actor_id(), 'service', 'revenue_settled',
          'revenue_transactions', v_txn.id::text,
          jsonb_build_object('amount_minor', p_amount_minor, 'currency', v_currency,
                             'allocation_bps', v_bps, 'reserve_minor', v_reserve));

  return v_txn;
end;
$$;

-- -----------------------------------------------------------------------------
-- claim_daily_checkin: one check-in per user per local date, streak-aware.
-- Duplicate calls for the same date return the existing row (no double
-- credit). Points come from settings 'checkin_rewards'
--   {"base_points":10,"streak_bonus_per_day":2,"max_streak_bonus":20}
-- p_date is the user's local date from the server; ±1 day of slack is
-- allowed for timezones, anything further is rejected as backdating/future.
-- -----------------------------------------------------------------------------
create or replace function public.claim_daily_checkin(
  p_user_id uuid,
  p_date    date default current_date
)
returns public.checkins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.checkins%rowtype;
  v_checkin  public.checkins%rowtype;
  v_streak   integer;
  v_cfg      jsonb;
  v_points   bigint;
  v_entry    public.points_ledger%rowtype;
begin
  if p_date is null or p_date < current_date - 1 or p_date > current_date + 1 then
    raise exception 'claim_daily_checkin: date % is outside the allowed window', p_date;
  end if;

  perform 1 from public.users where id = p_user_id for update;
  if not found then
    raise exception 'claim_daily_checkin: user % not found', p_user_id;
  end if;

  select * into v_existing from public.checkins
  where user_id = p_user_id and checkin_date = p_date;
  if found then
    return v_existing;
  end if;

  select streak_day + 1 into v_streak from public.checkins
  where user_id = p_user_id and checkin_date = p_date - 1;
  v_streak := coalesce(v_streak, 1);

  select value into v_cfg from public.settings where key = 'checkin_rewards';
  v_points := coalesce((v_cfg ->> 'base_points')::bigint, 10)
            + least((v_streak - 1) * coalesce((v_cfg ->> 'streak_bonus_per_day')::bigint, 2),
                    coalesce((v_cfg ->> 'max_streak_bonus')::bigint, 20));

  insert into public.checkins (user_id, checkin_date, streak_day, points_awarded)
  values (p_user_id, p_date, v_streak, v_points)
  returning * into v_checkin;

  if v_points > 0 then
    v_entry := public.credit_points(
      p_user_id, v_points, 'Daily check-in', 'checkin', v_checkin.id::text,
      'checkin:' || p_user_id::text || ':' || p_date::text, 'verified', null,
      jsonb_build_object('streak_day', v_streak));
    update public.checkins set ledger_entry_id = v_entry.id where id = v_checkin.id
    returning * into v_checkin;
  end if;

  return v_checkin;
end;
$$;

-- -----------------------------------------------------------------------------
-- redeem_code: duplicate-safe. The stored value is the SHA-256 hex of
-- upper(trim(code)); the plaintext code is never stored or audited.
-- Re-redeeming with the same user returns the original redemption.
-- -----------------------------------------------------------------------------
create or replace function public.redeem_code(
  p_user_id uuid,
  p_code    text
)
returns public.redeem_code_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash       text := encode(sha256(convert_to(upper(btrim(coalesce(p_code, ''))), 'UTF8')), 'hex');
  v_code       public.redeem_codes%rowtype;
  v_existing   public.redeem_code_redemptions%rowtype;
  v_redemption public.redeem_code_redemptions%rowtype;
  v_entry      public.points_ledger%rowtype;
begin
  if btrim(coalesce(p_code, '')) = '' then
    raise exception 'redeem_code: code is required';
  end if;

  perform 1 from public.users where id = p_user_id for update;
  if not found then
    raise exception 'redeem_code: user % not found', p_user_id;
  end if;

  select * into v_code from public.redeem_codes where code_hash = v_hash for update;
  if not found or not v_code.is_active then
    raise exception 'redeem_code: invalid code';
  end if;
  if v_code.starts_at is not null and v_code.starts_at > now() then
    raise exception 'redeem_code: code is not active yet';
  end if;
  if v_code.expires_at is not null and v_code.expires_at <= now() then
    raise exception 'redeem_code: code has expired';
  end if;

  select * into v_existing from public.redeem_code_redemptions
  where redeem_code_id = v_code.id and user_id = p_user_id;
  if found then
    return v_existing;
  end if;

  if v_code.max_redemptions is not null
     and v_code.redemption_count >= v_code.max_redemptions then
    raise exception 'redeem_code: code redemption limit reached';
  end if;

  insert into public.redeem_code_redemptions (redeem_code_id, user_id)
  values (v_code.id, p_user_id)
  returning * into v_redemption;

  update public.redeem_codes
  set redemption_count = redemption_count + 1
  where id = v_code.id;

  v_entry := public.credit_points(
    p_user_id, v_code.points_reward, 'Redeem code', 'redeem', v_code.id::text,
    'redeem:' || v_code.id::text || ':' || p_user_id::text, 'verified',
    v_code.season_id, '{}'::jsonb);

  update public.redeem_code_redemptions
  set ledger_entry_id = v_entry.id
  where id = v_redemption.id
  returning * into v_redemption;

  insert into public.audit_logs (actor_user_id, actor_type, action, entity_type, entity_id, metadata)
  values (p_user_id, 'user', 'redeem_code', 'redeem_codes', v_code.id::text,
          jsonb_build_object('points_reward', v_code.points_reward));

  return v_redemption;
end;
$$;

-- -----------------------------------------------------------------------------
-- complete_task: duplicate-safe per (user, task, period). p_period_key is
-- derived by the server from tasks.frequency ('once', a date, an ISO week,
-- a season slug). Manual/proof tasks require an approved submission.
-- Repeating the call returns the existing completion without re-crediting.
-- -----------------------------------------------------------------------------
create or replace function public.complete_task(
  p_user_id       uuid,
  p_task_id       uuid,
  p_period_key    text,
  p_submission_id uuid default null
)
returns public.task_completions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task       public.tasks%rowtype;
  v_existing   public.task_completions%rowtype;
  v_completion public.task_completions%rowtype;
  v_submission public.task_submissions%rowtype;
  v_entry      public.points_ledger%rowtype;
begin
  if btrim(coalesce(p_period_key, '')) = '' then
    raise exception 'complete_task: period_key is required';
  end if;

  perform 1 from public.users where id = p_user_id for update;
  if not found then
    raise exception 'complete_task: user % not found', p_user_id;
  end if;

  select * into v_existing from public.task_completions
  where user_id = p_user_id and task_id = p_task_id and period_key = p_period_key;
  if found then
    return v_existing;
  end if;

  select * into v_task from public.tasks where id = p_task_id;
  if not found then
    raise exception 'complete_task: task % not found', p_task_id;
  end if;
  if v_task.status <> 'active'
     or (v_task.starts_at is not null and v_task.starts_at > now())
     or (v_task.ends_at is not null and v_task.ends_at <= now()) then
    raise exception 'complete_task: task % is not currently active', v_task.slug;
  end if;

  if p_submission_id is not null then
    select * into v_submission from public.task_submissions where id = p_submission_id;
    if not found or v_submission.user_id <> p_user_id or v_submission.task_id <> p_task_id then
      raise exception 'complete_task: submission does not belong to this user/task';
    end if;
  end if;
  if (v_task.verification_mode = 'manual' or v_task.requires_proof)
     and (p_submission_id is null or v_submission.status <> 'approved') then
    raise exception 'complete_task: task % requires an approved submission', v_task.slug;
  end if;

  begin
    if v_task.points_reward > 0 then
      v_entry := public.credit_points(
        p_user_id, v_task.points_reward, 'Task completed: ' || v_task.title,
        'task', v_task.id::text,
        'task:' || v_task.id::text || ':' || p_user_id::text || ':' || p_period_key,
        'verified', null, jsonb_build_object('task_slug', v_task.slug));
    end if;

    insert into public.task_completions (
      user_id, task_id, period_key, submission_id, points_awarded, ledger_entry_id
    ) values (
      p_user_id, p_task_id, p_period_key, p_submission_id,
      v_task.points_reward, v_entry.id
    )
    returning * into v_completion;
  exception when unique_violation then
    select * into v_existing from public.task_completions
    where user_id = p_user_id and task_id = p_task_id and period_key = p_period_key;
    return v_existing;
  end;

  return v_completion;
end;
$$;

-- -----------------------------------------------------------------------------
-- record_ad_event: duplicate provider events are safe (UNIQUE provider +
-- provider_event_id; replay returns the original row). Only 'rewarded'
-- events award points, subject to the placement cooldown and daily cap.
-- A rewarded event inside the cooldown / over the cap is still recorded
-- (for audit) with points_awarded = 0 and a flag in metadata, so provider
-- retries stay idempotent instead of erroring.
-- -----------------------------------------------------------------------------
create or replace function public.record_ad_event(
  p_provider_id       uuid,
  p_placement_id      uuid,
  p_user_id           uuid,
  p_provider_event_id text,
  p_event_type        public.ad_event_type,
  p_occurred_at       timestamptz default now(),
  p_metadata          jsonb default '{}'::jsonb
)
returns public.ad_events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing  public.ad_events%rowtype;
  v_event     public.ad_events%rowtype;
  v_placement public.ad_placements%rowtype;
  v_points    bigint := 0;
  v_flags     jsonb := '{}'::jsonb;
  v_entry     public.points_ledger%rowtype;
begin
  if btrim(coalesce(p_provider_event_id, '')) = '' then
    raise exception 'record_ad_event: provider_event_id is required';
  end if;

  select * into v_existing from public.ad_events
  where provider_id = p_provider_id and provider_event_id = p_provider_event_id;
  if found then
    return v_existing;
  end if;

  if not exists (select 1 from public.ad_providers where id = p_provider_id) then
    raise exception 'record_ad_event: provider % not found', p_provider_id;
  end if;

  if p_placement_id is not null then
    select * into v_placement from public.ad_placements where id = p_placement_id;
    if not found or v_placement.provider_id <> p_provider_id then
      raise exception 'record_ad_event: placement does not belong to provider';
    end if;
  end if;

  if p_event_type = 'rewarded' and p_user_id is not null
     and v_placement.id is not null and v_placement.points_reward > 0 then
    if not v_placement.is_active then
      v_flags := v_flags || jsonb_build_object('placement_inactive', true);
    else
      perform 1 from public.users where id = p_user_id for update;
      if not found then
        raise exception 'record_ad_event: user % not found', p_user_id;
      end if;

      if exists (
        select 1 from public.ad_events
        where user_id = p_user_id and placement_id = p_placement_id
          and event_type = 'rewarded' and points_awarded > 0
          and created_at > now() - make_interval(secs => v_placement.cooldown_seconds)
      ) then
        v_flags := v_flags || jsonb_build_object('cooldown_applied', true);
      elsif v_placement.daily_cap is not null and (
        select count(*) from public.ad_events
        where user_id = p_user_id and placement_id = p_placement_id
          and event_type = 'rewarded' and points_awarded > 0
          and created_at >= date_trunc('day', now())
      ) >= v_placement.daily_cap then
        v_flags := v_flags || jsonb_build_object('daily_cap_applied', true);
      else
        v_points := v_placement.points_reward;
      end if;
    end if;
  end if;

  begin
    insert into public.ad_events (
      provider_id, placement_id, user_id, provider_event_id, event_type,
      points_awarded, metadata, occurred_at
    ) values (
      p_provider_id, p_placement_id, p_user_id, p_provider_event_id, p_event_type,
      v_points, coalesce(p_metadata, '{}'::jsonb) || v_flags,
      coalesce(p_occurred_at, now())
    )
    returning * into v_event;
  exception when unique_violation then
    select * into v_existing from public.ad_events
    where provider_id = p_provider_id and provider_event_id = p_provider_event_id;
    return v_existing;
  end;

  if v_points > 0 then
    v_entry := public.credit_points(
      p_user_id, v_points, 'Rewarded ad', 'ad', v_event.id::text,
      'ad:' || p_provider_id::text || ':' || p_provider_event_id,
      'verified', null, jsonb_build_object('placement_id', p_placement_id));
    update public.ad_events set ledger_entry_id = v_entry.id where id = v_event.id
    returning * into v_event;
  end if;

  return v_event;
end;
$$;

-- -----------------------------------------------------------------------------
-- Games: server-issued sessions + capped score submission.
-- create_game_session enforces the per-game cooldown between sessions.
-- submit_game_score only accepts an 'issued', unexpired session owned by
-- the user; points are capped at games.max_points; implausible durations
-- (below min / above max + grace) burn the session as an invalid score
-- with 0 points instead of erroring, so it cannot be retried into a pass.
-- Daily cap: after games.daily_cap rewarded sessions in a day, further
-- scores are recorded valid but award 0 points.
-- -----------------------------------------------------------------------------
create or replace function public.create_game_session(
  p_user_id uuid,
  p_game_id text
)
returns public.game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user    public.users%rowtype;
  v_game    public.games%rowtype;
  v_session public.game_sessions%rowtype;
begin
  -- Lock the user row so concurrent session requests cannot both slip
  -- past the cooldown check below.
  select * into v_user from public.users where id = p_user_id for update;
  if not found then
    raise exception 'create_game_session: user % not found', p_user_id;
  end if;
  if v_user.status <> 'active' then
    raise exception 'create_game_session: user is not active';
  end if;

  select * into v_game from public.games where id = p_game_id;
  if not found or not v_game.is_active then
    raise exception 'create_game_session: game % is not available', p_game_id;
  end if;

  if exists (
    select 1 from public.game_sessions
    where user_id = p_user_id and game_id = p_game_id
      and created_at > now() - make_interval(secs => v_game.cooldown_seconds)
  ) then
    raise exception 'create_game_session: cooldown active for game %', p_game_id;
  end if;

  insert into public.game_sessions (user_id, game_id, seed, nonce, expires_at)
  values (
    p_user_id, p_game_id,
    replace(gen_random_uuid()::text, '-', ''),
    replace(gen_random_uuid()::text, '-', ''),
    now() + make_interval(secs => v_game.max_duration_seconds + 120)
  )
  returning * into v_session;

  return v_session;
end;
$$;

create or replace function public.submit_game_score(
  p_session_id       uuid,
  p_user_id          uuid,
  p_score            bigint,
  p_duration_seconds integer
)
returns public.game_scores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.game_sessions%rowtype;
  v_game    public.games%rowtype;
  v_score   public.game_scores%rowtype;
  v_points  bigint := 0;
  v_valid   boolean := true;
  v_reason  text;
  v_entry   public.points_ledger%rowtype;
begin
  if p_score is null or p_score < 0 then
    raise exception 'submit_game_score: score must be non-negative';
  end if;

  perform 1 from public.users where id = p_user_id for update;
  if not found then
    raise exception 'submit_game_score: user % not found', p_user_id;
  end if;

  select * into v_session from public.game_sessions where id = p_session_id for update;
  if not found or v_session.user_id <> p_user_id then
    raise exception 'submit_game_score: session not found for this user';
  end if;
  if v_session.status <> 'issued' then
    raise exception 'submit_game_score: session already %', v_session.status;
  end if;

  select * into v_game from public.games where id = v_session.game_id;

  if now() > v_session.expires_at then
    v_valid := false; v_reason := 'session_expired';
  elsif p_duration_seconds is null
        or p_duration_seconds < v_game.min_duration_seconds
        or p_duration_seconds > v_game.max_duration_seconds + 30 then
    v_valid := false; v_reason := 'implausible_duration';
  end if;

  if v_valid then
    -- Hard server cap: whatever the client claims, points never exceed
    -- games.max_points for one session.
    v_points := least(p_score, v_game.max_points);

    if v_game.daily_cap is not null and v_points > 0 and (
      select count(*) from public.game_scores
      where user_id = p_user_id and game_id = v_game.id
        and is_valid and points_awarded > 0
        and created_at >= date_trunc('day', now())
    ) >= v_game.daily_cap then
      v_points := 0;
      v_reason := 'daily_cap_reached';
    end if;
  end if;

  insert into public.game_scores (
    session_id, user_id, game_id, score, points_awarded,
    duration_seconds, is_valid, invalid_reason
  ) values (
    p_session_id, p_user_id, v_session.game_id, p_score, v_points,
    p_duration_seconds, v_valid, v_reason
  )
  returning * into v_score;

  update public.game_sessions
  set status = case when v_reason = 'session_expired'
                    then 'expired'::public.game_session_status
                    else 'submitted'::public.game_session_status end,
      submitted_at = now()
  where id = p_session_id;

  if v_points > 0 then
    v_entry := public.credit_points(
      p_user_id, v_points, 'Game reward: ' || v_game.name, 'game',
      p_session_id::text, 'game:' || p_session_id::text, 'verified', null,
      jsonb_build_object('game_id', v_game.id, 'score', p_score));
    update public.game_scores set ledger_entry_id = v_entry.id where id = v_score.id
    returning * into v_score;
  end if;

  return v_score;
end;
$$;

-- -----------------------------------------------------------------------------
-- qualify_referral: pay the referral reward once the referee has done the
-- qualifying activity (server decides what qualifies, e.g. first task +
-- check-in; p_qualifying_activity records what it was). Idempotent: an
-- already-verified referral is returned unchanged; a rejected one stays
-- rejected. Rewards come from settings 'referral_rewards'
--   {"referrer_points":100,"referee_points":50}
-- unless p_reward_points overrides the referrer amount.
-- -----------------------------------------------------------------------------
create or replace function public.qualify_referral(
  p_referee_id          uuid,
  p_qualifying_activity text,
  p_reward_points       bigint default null
)
returns public.referrals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referral      public.referrals%rowtype;
  v_cfg           jsonb;
  v_referrer_pts  bigint;
  v_referee_pts   bigint;
  v_entry         public.points_ledger%rowtype;
begin
  select * into v_referral from public.referrals
  where referee_id = p_referee_id for update;
  if not found then
    raise exception 'qualify_referral: no referral for referee %', p_referee_id;
  end if;
  if v_referral.status <> 'pending' then
    return v_referral;  -- verified: already paid; rejected: stays rejected
  end if;

  select value into v_cfg from public.settings where key = 'referral_rewards';
  v_referrer_pts := coalesce(p_reward_points,
                             (v_cfg ->> 'referrer_points')::bigint, 100);
  v_referee_pts  := coalesce((v_cfg ->> 'referee_points')::bigint, 50);

  if v_referrer_pts > 0 then
    v_entry := public.credit_points(
      v_referral.referrer_id, v_referrer_pts, 'Referral reward', 'referral',
      v_referral.id::text, 'referral:' || v_referral.id::text, 'verified', null,
      jsonb_build_object('referee_id', p_referee_id,
                         'qualifying_activity', p_qualifying_activity));
  end if;

  if v_referee_pts > 0 then
    perform public.credit_points(
      p_referee_id, v_referee_pts, 'Referral welcome bonus', 'referral',
      v_referral.id::text, 'referral-bonus:' || v_referral.id::text,
      'verified', null,
      jsonb_build_object('referrer_id', v_referral.referrer_id));
  end if;

  update public.referrals
  set status = 'verified',
      qualifying_activity = p_qualifying_activity,
      qualified_at = now(),
      reward_points = v_referrer_pts,
      ledger_entry_id = v_entry.id
  where id = v_referral.id
  returning * into v_referral;

  return v_referral;
end;
$$;

-- -----------------------------------------------------------------------------
-- Lock down execution: service_role only. (current_app_user_id / is_admin
-- were granted to client roles in 0002 because RLS policies need them.)
-- -----------------------------------------------------------------------------
revoke all on function public.current_active_season_id() from public, anon, authenticated;
revoke all on function public.audit_actor_id() from public, anon, authenticated;
revoke all on function public.credit_points(uuid, bigint, text, text, text, text, public.ledger_status, uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.set_ledger_entry_status(uuid, public.ledger_status)
  from public, anon, authenticated;
revoke all on function public.record_settled_revenue(uuid, text, bigint, text, timestamptz, jsonb)
  from public, anon, authenticated;
revoke all on function public.claim_daily_checkin(uuid, date) from public, anon, authenticated;
revoke all on function public.redeem_code(uuid, text) from public, anon, authenticated;
revoke all on function public.complete_task(uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.record_ad_event(uuid, uuid, uuid, text, public.ad_event_type, timestamptz, jsonb)
  from public, anon, authenticated;
revoke all on function public.create_game_session(uuid, text) from public, anon, authenticated;
revoke all on function public.submit_game_score(uuid, uuid, bigint, integer)
  from public, anon, authenticated;
revoke all on function public.qualify_referral(uuid, text, bigint) from public, anon, authenticated;

grant execute on function public.current_active_season_id() to service_role;
grant execute on function public.audit_actor_id() to service_role;
grant execute on function public.credit_points(uuid, bigint, text, text, text, text, public.ledger_status, uuid, jsonb)
  to service_role;
grant execute on function public.set_ledger_entry_status(uuid, public.ledger_status) to service_role;
grant execute on function public.record_settled_revenue(uuid, text, bigint, text, timestamptz, jsonb)
  to service_role;
grant execute on function public.claim_daily_checkin(uuid, date) to service_role;
grant execute on function public.redeem_code(uuid, text) to service_role;
grant execute on function public.complete_task(uuid, uuid, text, uuid) to service_role;
grant execute on function public.record_ad_event(uuid, uuid, uuid, text, public.ad_event_type, timestamptz, jsonb)
  to service_role;
grant execute on function public.create_game_session(uuid, text) to service_role;
grant execute on function public.submit_game_score(uuid, uuid, bigint, integer) to service_role;
grant execute on function public.qualify_referral(uuid, text, bigint) to service_role;
