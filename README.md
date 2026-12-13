# AIME Platform

Real, modular codebase for the AIME rewards & future airdrop ecosystem:
Telegram Mini App + public website + advertiser portal + protected admin,
backed by Supabase PostgreSQL. Points first; **no mainnet token, no
guaranteed earnings, no fake statistics, no simulated ad rewards in
production.**

Live: https://aimecrypto.vercel.app
Mini App: https://t.me/OfficialAimeBot/app

> Designer UI integrated exactly as provided (21 screens) and wired to
> real functionality.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres,
RLS, RPCs) · Telegram Mini App SDK (via WebApp global) · zod · qrcode ·
Vitest. Solana preparation is devnet-only.

## Structure
- `src/app/` — website (`/`), Mini App (`/app/*`), admin (`/admin/*`),
  advertiser (`/advertiser/*`), API routes (`/api/*`)
- `src/components/` — shell, UI primitives, ad placement, QR, 15 games
- `src/lib/` — pure logic (Telegram validation, money allocation, estimate,
  game caps, referral, idempotency, levels, Solana) + server auth/session/ads
- `supabase/migrations/` — schema, RLS, transactional RPCs; `seed.sql`
- `tests/` — Vitest unit tests for the pure logic
- `docs/` — setup, Telegram, ads, deployment, feature report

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
AIME launch live
