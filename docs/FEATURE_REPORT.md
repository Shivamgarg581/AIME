# AIME — Feature completion report

Built 2026-12-12. Nothing is deployed; no external accounts were created;
no credentials, users, revenue or token values were invented.

## Implemented + verified in this environment
- Modular Next.js 14 + TypeScript + Tailwind codebase (website, Mini App,
  admin, advertiser, API routes separated). `npm run build` succeeds;
  `tsc --noEmit` clean; server smoke test: `/`, `/app`, `/app/earn`,
  `/app/play`, `/app/airdrop`, `/admin`, `/advertiser` = 200,
  `/api/health` reports integrations honestly, `/api/me` = 401 unauthenticated.
- Pure logic + **57 Vitest tests passing**: Telegram initData HMAC validation
  (valid/tampered/expired/start_param), revenue allocation exact-sum integer
  math (50/25/15/10), estimate formula on total community points,
  game score caps/rejection, referral self/duplicate rejection,
  idempotency (duplicate + concurrent), levels/achievements, Solana address
  validation, zod schemas, rate limiter.
- 15 genuinely playable skill games (instructions, scoring, Play Again,
  onFinish once per run); game generators stress-tested (sequences, mazes
  BFS-solvable, quiz pools). Points are never awarded client-side.
- Supabase SQL: 33 tables, enums, indexes, RLS on all tables (users cannot
  write points/financials; financial tables not client-readable), append-only
  points ledger + audit logs enforced by triggers, transactional RPCs
  (credit_points idempotent, check-in, complete_task, review submission,
  redeem codes hashed, ad events duplicate/cooldown/cap-safe, game sessions
  server-issued + score caps, referral qualification, settled-revenue
  allocation snapshot 50/25/15/10 largest-remainder), seed with categories,
  12 tasks, 15 games, achievements, Genesis season (planned, undated),
  inactive ad providers/placements. **SQL not yet executed against a real
  Postgres** (none available here) — first apply should be staging/`supabase db reset`.
- Telegram: Mini App init/theme/safe-area, server initData validation,
  signed httpOnly session, profile sync, referral start_param attribution,
  bot webhook + /start /earn /airdrop /invite /help with Mini App buttons.
- Ads: modular providers (Monetag/AdsGram/direct/offerwall), rewarded
  placement UI, signed server postbacks, duplicate/cooldown/daily-cap in RPC.
  Production has NO simulated rewards; dev mock is env-gated and credits nothing.
- Earning: check-in/streak, admin-created tasks/categories (no code change),
  quiz server verification, review submissions, surveys/lessons/community
  task types, redeem codes, achievements/levels, seasons, referrals with
  real QR codes + Telegram share, leaderboard from verified points.
- Calculator: verified/pending points, reserve, total eligible community
  points denominator, conservative/expected/optimistic, unavailable state
  when no settled revenue. No token price anywhere.
- Admin: server-side auth (Telegram session + ADMIN_TELEGRAM_IDS or
  admin_roles; no browser PIN), overview, task CRUD + submission review,
  revenue recording + allocation settings (future-only), users + ledger
  adjustments, seasons (date changes require public reason + announcement),
  announcements, fraud/referrals, system health, CSV exports, audit log.
- Solana prep: devnet address validation, ownership challenge + ed25519
  signature verification, snapshot/allocation/claim tables. No mainnet token,
  no finalized supply/price/conversion.
- Security: zod validation, rate limiting (per-instance; use Redis/Upstash
  at scale), replay/duplicate protection, secrets server-only, security headers.

## Requires Shivam's credentials (exact list)
1. Supabase project: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` + run migrations/seed.
2. Telegram bot from @BotFather: `TELEGRAM_BOT_TOKEN`, bot username,
   Mini App short name, `TELEGRAM_WEBHOOK_SECRET`, `ADMIN_TELEGRAM_IDS`.
3. `SESSION_SECRET` (generate locally).
4. Monetag and/or AdsGram account ids + postback secrets (when ready).
5. Vercel account + domain for deployment; GitHub repo if desired.

## Designer files
No designer HTML files were found in the workspace (searched *aime* /
*obsidian*). The Obsidian Dark identity from the existing AIME app was
preserved instead. Designer assets were NOT integrated — supply them and
components can be restyled without touching logic.

## Future phase / known limitations
- SQL unexecuted against live Postgres; RLS/RPC behaviour needs staging test.
- Ad SDK client loading per provider docs; advertiser self-serve accounts +
  billing; support-ticket UI; notifications delivery; Hindi full i18n
  (language setting exists); light theme pending designer assets.
- Rate limiter is per-instance in-memory; move to Redis/Upstash for scale.
- Terms/Privacy pages are summaries — lawyer review before public launch.
- Token launch only after tokenomics, security and legal review + approval.
