# Free / Sponsored Solana Mainnet Deployment for AIME — Summary

*Researched 12 December 2026. Owner budget ₹0. Deployment need after the
Token-2022 switch: exact cost 0.002087575 SOL, funding target
**0.005 SOL (~₹27)**.*

## Short answer (honest)

**No legitimate, fully-free mainnet sponsorship program exists** that
pays token creation rent on demand. "Gasless" services cover only the
tiny transaction fee (~0.000005 SOL/signature), bill the developer
afterwards, or require you to fund the fee-payer yourself. Account
rent is ~99% of AIME's creation cost, and nobody donates it.

## What was checked

- **Solana Foundation grants** (solana.org/grants-funding): public-good
  projects, milestone-based, ~$40k average — wrong fit for a ₹27 need;
  primarily commercial tokens don't qualify.
- **Superteam India grants** (superteam.fun/earn): up to $10,000 but
  listings reported paused Oct–Dec 2026, KYC mandatory, ~30-day
  decisions, proof-of-work required. Revisit after traction.
- **Superteam Earn bounties**: free entry, content/design/dev, typical
  pools $100–500, one small win covers creation many times over.
  Competitive (100+ submissions), weeks-scale, KYC only on
  Superteam/Solana-sponsored listings. ✅ Realistic earn-it route.
- **Colosseum hackathons / Eternal**: free, $25,000 sprint award,
  startup competition — not a deployment-funding route.
- **Sponsored/gasless providers** (Pimlico hosted Kora, self-hosted
  Kora/Octane, Privy): a paymaster *can* be named rent payer (Pimlico
  max 0.1 SOL/tx), but mainnet sponsorship is billed to the developer
  (card + cost + surcharge); free tier is devnet only. Useful later to
  sponsor user claim transactions from revenue — not free SOL.
- **RPC developer credits** (Helius/QuickNode/Triton): pay for API
  calls, never convert to mainnet SOL. Use free tiers for scripts.
- **Mainnet faucets**: essentially don't exist; dust amounts and
  wallet-drainer scams. ❌ Never connect the owner wallet.
- **Devnet faucets**: free but worthless for mainnet; cannot pay
  mainnet rent. Not a substitute.
- **Launchpads** (pump.fun/Bags): fixed supply/bonding curve, mint
  authority not owner-controlled — not the official AIME token. ❌

## Ranked ₹0 funding plan for 0.005 SOL

1. **Community/human sponsor** sends 0.005 SOL or co-signs as
   fee/rent payer. Sponsor gains **no token authority** (mint, freeze
   and metadata authority stay with the owner wallet; implemented in
   `scripts/token/create-token.ts` via `FEE_PAYER_KEYPAIR`). Never
   promise token returns in exchange.
2. **AIME Monetag ad revenue**: first payout needs **$5 minimum**
   (PayPal/Skrill), roughly 1,000–10,000 rewarded impressions depending
   on eCPM/GEO, then manual conversion to SOL (exchange KYC). Revenue
   tracking is implemented: exact `estimated_price` per valued
   postback, pending rows in `revenue_transactions`, funding progress
   in Admin → AIME Token. Use business/operations share, not the
   community reserve, and record it in the revenue ledger.
3. **Superteam Earn bounty win**: builds proof-of-work for future
   grants at the same time.

## Rules

- Personal investment stays ₹0; no mainnet transaction without owner
  approval of final supply + explicit broadcast approval.
- Grants, bounty payouts and Indian exchanges require KYC and
  effectively 18+; accounts must be in the owner's own name.
- Anything claiming free mainnet SOL/token creation is a scam until
  proven otherwise.
