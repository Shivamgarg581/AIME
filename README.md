# AIME Platform

Real, modular codebase for the AIME rewards & future airdrop ecosystem:
Telegram Mini App + public website + advertiser portal + protected admin,
backed by Supabase PostgreSQL. Points first; **$AIME exists on Solana
Mainnet (mint `HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9`, supply
1,000,000,000) with no liquidity or market price yet. Points are separate
from the token; no guaranteed earnings, no fake statistics, no simulated
ad rewards in production. Monetag is the sole ad provider.**

> Designer note: no designer HTML files were found in the workspace when this
> repo was built, so the Obsidian Dark identity from the existing AIME app
> was preserved. Drop designer files in and restyle components to match —
> functionality is separated from presentation.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres,
RLS, RPCs) · Telegram Mini App SDK (via WebApp global) · zod · qrcode ·
Vitest. Solana Mainnet (Token-2022); RPC defaults to mainnet-beta.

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
npm run dev        # website + Mini App UI; account features show honest setup states
npm test           # unit tests
npm run typecheck
npm run build
```

## Go live (needs Shivam's credentials)
1. Create Supabase project, run migrations + seed → `docs/SETUP.md`
2. Create Telegram bot via @BotFather, set Mini App + webhook → `docs/TELEGRAM.md`
3. Fill `.env.local` from `.env.example`
4. Deploy on Vercel → `docs/DEPLOYMENT.md`
5. Monetag (sole ad provider, zone 12477738) → `docs/ADS.md`

See `docs/FEATURE_REPORT.md` for exactly what is implemented+tested vs
credential-required vs future phase.
<!-- deploy trigger -->
