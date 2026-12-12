# AIME Platform — Supabase database

PostgreSQL schema, Row Level Security, RPCs and seed data for AIME
(Next.js + TypeScript + Supabase). Points live in an append-only ledger;
money is integer minor units; revenue is only ever recorded once it has
actually settled, and is split into buckets at settlement time.

```
supabase/
  migrations/
    0001_schema.sql   extensions, enums, tables, indexes, updated_at triggers
    0002_rls.sql      RLS on every table, read policies, admin checks
    0003_rpcs.sql     credit/revenue/check-in/redeem/task/ad/game/referral RPCs,
                      append-only triggers, audit triggers
  seed.sql            categories, starter tasks, 15 games, achievements,
                      Genesis season (planned), settings defaults
  README.md           this file
```

No users, revenue, statistics or redeem codes are seeded. The Genesis
season is seeded as `planned` with no dates; an admin sets real dates and
activates it when the season actually starts.

## Applying

### Option A — Supabase CLI (recommended)

```bash
# from the repo root, with the Supabase CLI installed and logged in
supabase link --project-ref <your-project-ref>
supabase db push          # applies migrations/ in order: 0001, 0002, 0003, 0004
```

Then apply the seed once, e.g. with `psql` against the project's
connection string (Dashboard → Project Settings → Database):

```bash
psql "$DATABASE_URL" -f supabase/seed.sql
```

For local development, `supabase start` + `supabase db reset` applies the
migrations and then `supabase/seed.sql` automatically.

### Option B — SQL editor

In the Supabase Dashboard → SQL Editor, run the files **in this exact
order**, each as one query:

1. `migrations/0001_schema.sql`
2. `migrations/0002_rls.sql`
3. `migrations/0003_rpcs.sql`
4. `migrations/0004_integration_alignment.sql`
4. `seed.sql`

The SQL is idempotent where practical (`IF NOT EXISTS`, guarded enum
creation, `ON CONFLICT DO NOTHING` in the seed, drop-and-recreate
policies/triggers), so an accidental re-run should not corrupt anything —
but treat migrations as apply-once, in order. The seed never overwrites
admin edits or tuned settings on re-run.

Requires a Supabase project (the schema references `auth.users` for the
optional Supabase Auth link, and the `anon` / `authenticated` /
`service_role` roles). PostgreSQL 13+ (uses core `gen_random_uuid()` and
`sha256()`; `pgcrypto` is enabled for completeness).

## Security model

### The service-role key is a master key — server only

All writes happen from the app server with the **service-role key**, after
the server validates Telegram `initData` (or an admin session). The
service role bypasses RLS entirely. **Never** ship it to a browser,
Telegram WebApp client, or mobile app, and never commit it. Clients get
only the anon key, which under these policies can do very little (below).

### RLS: clients are read-only

RLS is enabled on **every** table. No policy = no access.

| Who | Can read | Can write |
|---|---|---|
| `anon` | Active tasks/categories, games, achievements, published announcements, non-draft seasons, active ad providers/placements | nothing |
| `authenticated` | Above, plus **their own rows** (users, points_ledger, task submissions/completions, referrals, notifications, wallet addresses, game sessions/scores, achievements, check-ins, support tickets, airdrop allocations, redeem redemptions), mapped via `users.auth_user_id = auth.uid()` (`current_app_user_id()`) | nothing, except admins (below) |
| Admin (`admin_roles` row, checked by `is_admin()`) | Everything client-readable | Catalogue content only: tasks, categories, games, achievements, announcements, seasons |
| `service_role` (server) | everything | everything, via the RPCs |

Deliberately **no client write policy at all** — not even for admins — on
`points_ledger`, `revenue_transactions`, `revenue_allocations`,
`reward_reserves`, `ad_events`, `redeem_codes`, `settings`,
`admin_roles`, `audit_logs` and `sessions`. Those change only from the
server, so every change is validated and audited. `sessions`,
`settings`, revenue/reserve tables, `ad_events`, `redeem_codes`,
`audit_logs`, `admin_roles`, `fraud_reports` and `airdrop_snapshots`
aren't even client-readable; admin screens for them must go through the
server API.

### Points ledger is append-only

`points_ledger` rows can never be deleted and their amount/user/key can
never change — a trigger enforces this even against the service role.
The only legal mutation is a status transition
(`pending → verified`, `pending → reversed`, `verified → reversed`)
through `set_ledger_entry_status()`. `users.points_balance` /
`pending_points` are caches maintained in the same transaction as the
ledger insert, under a row lock on the user; the ledger is the truth.
Every credit carries a unique `idempotency_key`, so retries and webhook
replays return the original entry instead of double-crediting, and a
balance can never go negative.

### Revenue allocation

`record_settled_revenue()` is called only when money has actually
settled from a provider. It splits the amount by the current
`settings.allocation_bps` (default 5000/2500/1500/1000 =
50% reward reserve / 25% operations / 15% growth / 10% treasury),
snapshots the bps and parts into `revenue_allocations` (immutable —
later settings changes don't rewrite history), and increments
`reward_reserves` by the reserve part. Rounding is largest-remainder on
integer minor units, so parts always sum exactly to the settled amount.
Replaying the same `(provider_id, provider_reference)` returns the
original transaction without re-allocating.

### RPCs (service-role only)

All functions are `SECURITY DEFINER` with pinned `search_path`, revoked
from `public`/`anon`/`authenticated`, granted to `service_role`:
`credit_points`, `set_ledger_entry_status`, `record_settled_revenue`,
`claim_daily_checkin`, `redeem_code`, `complete_task`, `record_ad_event`,
`create_game_session`, `submit_game_score`, `qualify_referral`.
Each is duplicate-safe (idempotency key / unique constraint / existing-row
return) and enforces its caps server-side: task period uniqueness, ad
cooldown + daily cap, game `max_points` cap + duration sanity + daily
cap, check-in streak, redeem-code limits (only the SHA-256 hash of a code
is stored), referral qualification before payment.

### Audit

`audit_logs` is append-only. Triggers audit `settings` and `admin_roles`
(insert/update/delete) and catalogue tables (update/delete); the
financial RPCs write explicit audit rows. The server may set, per
transaction, `set_config('aime.actor_user_id', '<users.id>', true)` and
`aime.actor_type` so audit rows name the actor — only ever set a real
`users.id`, as it's a foreign key.

## Notes for the app server

- Create `users` rows server-side after Telegram auth; generate
  `referral_code` server-side (unique, 4–32 chars). Link
  `auth_user_id` only if/when a Supabase Auth account exists for the user.
- Derive task `period_key` from `tasks.frequency`
  (`once`, `2026-12-12`, `2026-W50`, season slug) and pass the user's
  local date to `claim_daily_checkin` (±1 day slack for timezones).
- Game scores: the client's score scale should map to at most
  `games.max_points`; anything above is capped, and implausible durations
  burn the session as an invalid 0-point score.
- Ad daily caps and game daily caps use the database server's day
  (`date_trunc('day', now())`); keep the project timezone in mind.
- Wallet ownership: issue `verification_challenge`, verify the Solana
  signature server-side, then set `ownership_verified`/`verified_at`.
