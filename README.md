# AIME Platform

Real, modular codebase for the AIME rewards & future airdrop ecosystem:
Telegram Mini App + public website + advertiser portal + protected admin,
backed by Supabase PostgreSQL. Points first; the reported **Mainnet token already exists**, but points are
not tokens and claims/trading are not live. No guaranteed earnings, fake
statistics or simulated ad rewards in production.

Live: https://aimecrypto.vercel.app
Mini App: https://t.me/OfficialAimeBot/app

> Designer UI integrated exactly as provided (21 screens) and wired to
> real functionality.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres,
RLS, RPCs) · Telegram Mini App SDK (via WebApp global) · zod · qrcode ·
Vitest. Existing AIME mint is on Solana Mainnet; duplicate token creation is disabled.

## Structure
- `src/app/` — website (`/`), Mini App (`/app/*`), admin (`/admin/*`),
  advertiser (`/advertiser/*`), API routes (`/api/*`)
- `src/components/` — shell, UI primitives, ad placement, QR, 15 games
- `src/lib/` — pure logic (Telegram validation, money allocation, estimate,
  game caps, referral, idempotency, levels, Solana) + server auth/session/ads
- `supabase/migrations/` — schema, RLS, transactional RPCs; `seed.sql`
- `tests/` — Vitest unit tests for the pure logic
- `docs/` — setup, Telegram, ads, deployment, feature report

## Published Mainnet mint

`HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9`

Verify supply, authorities and balances independently on Solana Explorer. Tokenomics
are an approved **planning allocation**, not an executed treasury transfer or
on-chain vesting schedule. Public trading and claims are separate future milestones.

## Security checklist before production

- Set a nonempty `TELEGRAM_WEBHOOK_SECRET` in Vercel and configure the same secret
  with Telegram `setWebhook`. The webhook deliberately returns 503 without it.
- Configure `SESSION_SECRET`, `ADMIN_TELEGRAM_IDS`, Telegram credentials and Supabase.
- Never send `/admin` login links into group chats; the bot now restricts them to
  direct messages. Links should remain secret until used.
- Review `/tokenomics` and `/transparency` as separate token and revenue policies.
- Apply required DB migrations, test real reward postbacks and perform manual
  wallet / Telegram login tests before promoting a deployment.
- Reverify the deployed token on-chain. Never use the duplicate mint endpoint.

## Quick start (no credentials)
```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build

AIME Monetag ads live
AIME Monetag popup and in-app ads live
AIME privacy and terms live
AIME token deployment ready
Admin sign-in link live
Balance fix live
Mint fix live
Resume Tx2 live
AIME token created on mainnet
Marketing manager live
Telegram login fix live
Session cookie fix live
Audit fixes live
Telegram auth fix live
Auth fix deploy retry
Monetag secret rotated
Monetag deploy retry
Domain live aimecrypto.cyou
Continue on Vercel

Deploy diagnostics

SDK fix deploy
Launch batch

AdsGram live

AdsGram deploy retry

Monetag second provider live


Monetag sole provider live


Monetag zone live


Monetag audit live


Secret fix live


More ad placements live
