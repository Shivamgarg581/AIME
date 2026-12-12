# AIME Cryptocurrency — Solana Mainnet Creation (Token-2022)

Real Token-2022 infrastructure. **Nothing has been deployed yet.** No
mainnet transaction will be broadcast without (1) funding in the fee-payer
wallet and (2) the owner's explicit approval (`AIME_MAINNET_APPROVED=yes`
+ `--execute`).

**Decision (12 Dec 2026):** owner Shivam approved switching from Original
SPL Token + Metaplex to **Solana Token-2022 with Metadata Pointer +
native Token Metadata only**. That approval covers the standard switch —
not broadcasting, not final supply.

## Configuration (configurable until owner approval)

| Item | Value |
|---|---|
| Name / Symbol | AIME / AIME |
| Standard | Token-2022 (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| Extensions enabled | Metadata Pointer + native Token Metadata ONLY |
| Extensions disabled | Transfer fee, transfer hook, permanent delegate, non-transferable, confidential transfer, default account state, mint close authority, interest-bearing, scaled UI amount, pausable — all off |
| Proposed supply | 1,000,000,000 AIME (configurable in `scripts/token/config.ts`, NOT final) |
| Decimals | 9 |
| Metadata | Native, stored in the mint; URI `https://aimecrypto.vercel.app/token-metadata.json` |
| Logo | `https://aimecrypto.vercel.app/designer/aime-coin.png` |
| Funding target | 0.005 SOL (covers exact cost with buffer) |
| Personal investment | ₹0 |

Allocations in `config.ts` are **unapproved placeholders** (community
airdrop 40%, future rewards 25%, treasury 15%, development 8%, founder
5%, partnerships 4%, future liquidity 3%). Do not publish/finalize
without owner approval. AIME Points stay off-chain and separate from
tokens until an approved distribution.

## Exact creation cost (live mainnet RPC, 12 Dec 2026)

From `npm run token:estimate` (read-only, genesis verified mainnet):

| Item | Lamports | SOL |
|---|---|---|
| Mint account rent (375 bytes: base mint + Metadata Pointer + native metadata) | 1,295,225 | 0.001295225 |
| Treasury ATA rent (170 bytes, Token-2022) | 767,350 | 0.00076735 |
| Transaction fees (5 signatures × 5,000) | 25,000 | 0.000025 |
| Protocol fee | 0 | 0 (no Metaplex 0.01 SOL fee) |
| **Total** | **2,087,575** | **0.002087575 SOL** |

Funding target **0.005 SOL** covers this with buffer for fee variance.
Rent is locked in the accounts (mint effectively permanent). Re-run the
estimate immediately before deployment; rent parameters can change.

## Compatibility (metadata-only configuration)

- Phantom — supported, name/logo from native metadata
- Solflare — supported, name/logo from native metadata
- Solscan — supported
- Solana Explorer — supported
- Jupiter — supported
- Raydium CPMM/CLMM — supported; legacy AMM v4 — not supported

Compatibility problems with Token-2022 in the wild come from other
extensions (transfer fee, permanent delegate, non-transferable), which
AIME does not enable. There is no in-place migration between token
programs; the standard is chosen correctly before launch.

## Zero-budget funding (₹0 personal investment)

See `docs/SPONSORSHIP.md`. Summary: no legitimate free mainnet
sponsorship program exists. Real paths to 0.005 SOL (~₹27):

1. **Community/human sponsor (sponsored fee-payer, implemented):** a
   sponsor pays rent/fees while the owner's wallet is mint + freeze +
   metadata authority and owns the treasury ATA. The sponsor **cannot**
   mint, freeze, change metadata, or take the token — paying fees gives
   zero ownership. Set `FEE_PAYER_KEYPAIR` to the sponsor's local
   keypair; owner signs authority actions. Never promise token returns
   in exchange for sponsorship.
2. **Monetag ad revenue:** valued postbacks record `estimated_price`
   (exact estimate in `ad_events` metadata; ≥1¢ estimates also get an
   idempotent pending `revenue_transactions` row). Admin token
   dashboard shows estimated pending vs Monetag's **$5 minimum payout**
   and settled revenue. Estimated ≠ settled; conversion to SOL is
   manual (PayPal + exchange KYC). Deployment cost should come from
   business/operations share, recorded in the revenue ledger — not the
   community reserve.
3. **Superteam Earn bounties:** free entry content/design bounties;
   competitive, weeks-scale, KYC on Superteam/Solana-sponsored listings.
4. Avoid mainnet faucets, "free token creator" sites and launchpads:
   dust, scams, or wrong token structure. Never connect the owner
   wallet to them.

## Owner dashboard

Admin → AIME Token (`/admin/token`): Phantom/Solflare connect (public
address only), mainnet balance + funding check, supply/decimals config
with approval checkbox, logo/metadata preview, exact cost breakdown,
compatibility list, Monetag funding progress, transaction preview,
approve button gated by wallet + balance + supply approval. The web
dashboard **never broadcasts**; execution stays in the approval-gated
script below. Mint address shows honest "not deployed yet" until
`NEXT_PUBLIC_AIME_MINT_ADDRESS` is set after real deployment.

## Airdrop infrastructure (existing)

Seasons, points ledger, eligibility, wallet linking + ownership
verification, `airdrop_snapshots`, `airdrop_allocations` (points at
snapshot, token base units, claim status, tx signature), revenue
allocations/reserves (50/25/15/10 at settlement), estimate calculator,
and claim dashboard already exist. Distribution itself stays locked
until: token deployed, final allocation approved, snapshot taken.
Claim-based distribution (user pays own ATA rent) is essential at
scale — funding recipient ATAs costs ~0.00077 SOL per user.

## Windows setup (owner laptop)

Only Node.js + Git are needed. **No Rust, Cargo, WSL, or Solana CLI
required** (the TypeScript SDK does everything).

1. Install Node.js LTS (≥18.17) from nodejs.org and Git from git-scm.com.
2. `git clone <repo>` then `cd aime-platform && npm install`
3. `npm run token:estimate` — exact live cost, read-only.
4. `npm run token:wallet` — creates `keys/owner-keypair.json` **locally**
   (gitignored). Back it up offline. Import into Phantom/Solflare if
   desired. Never share the file, private key, or recovery phrase with
   anyone — including Muse, "support", or sponsor.
5. Fund fee-payer (owner wallet, or sponsor) with ≥0.005 SOL.
6. Dry run: `npm run token:create` (builds + simulates Tx1; Tx2
   simulation needs the mint from Tx1 and is re-simulated after Tx1
   confirms during real execution; broadcasts nothing).
7. Deploy only after final approval of supply/allocations:
   `set AIME_MAINNET_APPROVED=yes` (cmd) / `$env:AIME_MAINNET_APPROVED="yes"`
   (PowerShell), then `npm run token:create -- --execute`.
8. Verify: `npm run token:verify -- <MINT_ADDRESS>` (program, supply,
   authorities, extensions, native metadata) and Solana Explorer.
   Deployment report (mint, signatures) is written to
   `token-deployment-report.json` only after real execution. Then set
   `NEXT_PUBLIC_AIME_MINT_ADDRESS` in Vercel env.

## Authority & revocation consequences

- **Mint authority (owner):** can create more supply. Revoking makes
  supply permanently fixed but ends all future minting — only after
  full supply is minted and owner approves.
- **Freeze authority (owner):** can freeze token accounts. Revoking
  removes that power permanently.
- **Metadata update authority (owner):** can change name/logo/URI.
  Revoking locks branding forever.
- Never revoke anything without explaining + explicit owner approval.
- Multisig treasury (e.g. Squads) recommended before holding
  meaningful value.

## Security rules

- Keypairs live only in gitignored `keys/` on the owner's machine.
- Scripts refuse non-mainnet RPC (genesis check), check balance,
  simulate before broadcast, refuse `--execute` without approval env.
- Points ≠ tokens; no price/listing/profit claims until real.
- India/global legal, tax, KYC/AML and eligibility review required
  before public distribution or any sale — not legal advice.

## Status

- ✅ Token-2022 infrastructure built + tested (config, estimate,
  wallet, create w/ simulation + gates, verify, metadata JSON, owner
  dashboard, Monetag revenue tracking).
- ⏳ Pending: funding 0.005 SOL (sponsor / Monetag payout / bounty),
  owner approval of final supply/allocations, then `--execute`.
- ❌ Not deployed: no mint address exists yet. Do not share any "AIME
  mint" address until the deployment report exists.
