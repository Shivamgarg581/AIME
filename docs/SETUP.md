# Setup

## 1. Supabase
1. Create a free project at supabase.com.
2. SQL Editor (or Supabase CLI `supabase db push`): run in order
   `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_rpcs.sql`, `0004_integration_alignment.sql`
   (plus any later numbered migrations), then `supabase/seed.sql`.
3. Project Settings → API: copy Project URL, anon key, service_role key
   into `.env.local`. The service-role key is server-only — never expose it.

## 2. Environment
`cp .env.example .env.local`, fill values, generate `SESSION_SECRET` with
`openssl rand -hex 32`, put your Telegram numeric id in `ADMIN_TELEGRAM_IDS`
(get it from @userinfobot) for owner admin access.

## 3. Run
`npm install && npm run dev` → website `/`, Mini App `/app`, admin `/admin`.
Inside Telegram the Mini App signs you in automatically (server-validated
initData); in a normal browser account features stay locked by design.

## 4. Verify
- `GET /api/health` shows which integrations are configured (booleans only).
- Complete a task in Telegram → points appear in `/app/profile` history and
  in Supabase `points_ledger` (append-only).
