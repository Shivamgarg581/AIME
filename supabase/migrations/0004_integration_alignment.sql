-- =============================================================================
-- AIME Platform — 0004: integration alignment
-- * Allocation buckets renamed to the product labels (percentages unchanged):
--   community 50% / business 25% / operations 15% / security 10%.
-- * Additive columns the API uses (Telegram profile names, season budget,
--   announcement audience/pin).
-- * review_task_submission + total_eligible_community_points RPCs.
-- Apply after 0003, before seed.sql (seed uses the new bucket names).
-- =============================================================================

alter type public.allocation_bucket rename value 'operations' to 'business';
alter type public.allocation_bucket rename value 'growth' to 'operations';
alter type public.allocation_bucket rename value 'treasury' to 'security';
alter type public.allocation_bucket rename value 'reward_reserve' to 'community';

-- If settings were already seeded with old keys, migrate them in place.
update public.settings
set value = jsonb_build_object(
  'community', coalesce((value->>'reward_reserve')::int, (value->>'community')::int, 5000),
  'business', coalesce((value->>'operations')::int, (value->>'business')::int, 2500),
  'operations', coalesce((value->>'growth')::int, (value->>'operations')::int, 1500),
  'security', coalesce((value->>'treasury')::int, (value->>'security')::int, 1000))
where key = 'allocation_bps';

alter table public.users add column if not exists first_name text;
alter table public.users add column if not exists last_name text;
alter table public.seasons add column if not exists reward_budget_minor bigint not null default 0;
alter table public.seasons add column if not exists currency char(3) not null default 'USD';
alter table public.seasons add column if not exists eligibility jsonb not null default '{}'::jsonb;
alter table public.announcements add column if not exists audience text not null default 'all';
alter table public.announcements add column if not exists is_pinned boolean not null default false;

-- record_settled_revenue recreated with the renamed buckets (logic unchanged
-- from 0003: idempotent per provider reference, largest-remainder integer
-- split, allocation snapshot, community share increments reward_reserves).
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
  from (values ('community'), ('business'), ('operations'), ('security')) as b(bucket);
  if v_bps_sum <> 10000
     or not (v_bps ?& array['community', 'business', 'operations', 'security'])
     or exists (
       select 1
       from (values ('community'), ('business'), ('operations'), ('security')) as b(bucket)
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
    from (values ('community', 1), ('business', 2),
                 ('operations', 3), ('security', 4)) as b(bucket, ord)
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
  where revenue_transaction_id = v_txn.id and bucket = 'community';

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

revoke all on function public.record_settled_revenue(uuid, text, bigint, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.record_settled_revenue(uuid, text, bigint, text, timestamptz, jsonb) to service_role;

-- Total verified points of active users: denominator for allocation estimates.
-- (Never substitute an individual balance for this.)
create or replace function public.total_eligible_community_points()
returns bigint
language sql
security definer
set search_path = public
as $$
  select coalesce(sum(points_balance), 0)::bigint from public.users where status = 'active';
$$;
revoke all on function public.total_eligible_community_points() from public, anon, authenticated;
grant execute on function public.total_eligible_community_points() to service_role;

-- Admin review of a manual/proof task submission. Approval credits points
-- exactly once via complete_task (period derived from task frequency);
-- rejection never credits. Re-reviewing a decided submission is a no-op
-- returning its current state.
create or replace function public.review_task_submission(
  p_submission_id uuid,
  p_approve boolean,
  p_reviewer_id uuid
)
returns public.task_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.task_submissions%rowtype;
  v_task public.tasks%rowtype;
  v_period text;
begin
  select * into v_sub from public.task_submissions where id = p_submission_id for update;
  if not found then raise exception 'review_task_submission: submission not found'; end if;
  if v_sub.status <> 'pending' then return v_sub; end if;
  update public.task_submissions
    set status = case when p_approve then 'approved'::public.submission_status else 'rejected'::public.submission_status end,
        reviewed_by = p_reviewer_id, reviewed_at = now()
    where id = p_submission_id
    returning * into v_sub;
  if p_approve then
    select * into v_task from public.tasks where id = v_sub.task_id;
    v_period := case v_task.frequency
      when 'daily' then to_char(current_date, 'YYYY-MM-DD')
      when 'weekly' then to_char(current_date, 'IYYY-"W"IW')
      when 'seasonal' then 'season'
      else 'once' end;
    perform public.complete_task(v_sub.user_id, v_sub.task_id, v_period, v_sub.id);
  end if;
  return v_sub;
end;
$$;
revoke all on function public.review_task_submission(uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.review_task_submission(uuid, boolean, uuid) to service_role;
