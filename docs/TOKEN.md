# AIME Cryptocurrency — Solana Mainnet Creation

Real SPL token infrastructure. **Nothing has been deployed yet.** No mainnet
transaction will be broadcast without (1) funding in the fee-payer wallet and
(2) the owner's explicit approval (`AIME_MAINNET_APPROVED=yes` + `--execute`).

## Configuration (configurable until owner approval)

| Item | Value |
|---|---|
| Name / Symbol | AIME / AIME |
| Standard | Original SPL Token (Phantom + Solflare compatible) |
| Proposed supply | 1,000,000,000 AIME (configurable in `scripts/token/config.ts`) |
| Decimals | 9 |
| Metadata | Metaplex Token Metadata, URI `https://aimecrypto.vercel.app/token-metadata.json` |
| Logo | `https://aimecrypto.vercel.app/designer/aime-coin.png` |

Allocations in `config.ts` are **unapproved placeholders** (community airdrop
40%, future rewards 25%, treasury 15%, development 8%, founder 5%,
partnerships 4%, future liquidity 3%). Do not publish/finalize without owner
approval. AIME Points stay off-chain and separate from tokens until an
approved distribution.

## Exact creation cost (live mainnet RPC, 12 Dec 2026)

From `npm run token:estimate` (read-only, genesis verified mainnet):

| Item | Lamports | SOL |
|---|---|---|
| Mint account rent (82 bytes) | 540,750 | 0.00054075 |
| Treasury ATA rent (165 bytes) | 754,475 | 0.000754475 |
| Metaplex metadata rent (679 bytes) | 2,078,025 | 0.002078025 |
| Metaplex metadata protocol fee | 10,000,000 | 0.01 |
| Transaction fees (5 signatures × 5,000) | 25,000 | 0.000025 |
| **Total** | **13,398,250** | **0.01339825 SOL** |

Fund the fee-payer with a little extra (e.g. 0.02 SOL) for fee variance.
Rent is locked in the accounts (mint/metadata effectively permanent).

## Zero-budget reality (₹0)

There is **no guaranteed free mainnet deployment**: someone must pay
0.01339825 SOL of rent+fees. Legitimate options:

1. **Sponsored fee payer (implemented):** a sponsor's wallet pays rent/fees
   while the owner's wallet is mint + freeze + metadata authority and owns
   the treasury ATA. The sponsor **cannot** mint, freeze, change metadata,
   or take the token — paying fees gives zero ownership. Set
   `FEE_PAYER_KEYPAIR` to the sponsor's local keypair; owner signs authority
   actions. (Sponsor must cooperate/sign; never hand a sponsor your key.)
2. **Grants/credits:** Solana Foundation / ecosystem grants and hackathon
   prizes exist but are competitive, slow, and not guaranteed — do not plan
   launch dates around them.
3. **Revenue first:** wait until settled ad revenue covers ~0.005 SOL, then
   deploy. This is the honest default for AIME's revenue-funded model.
4. Avoid "free token creator" websites: they often keep mint authority,
   inject fees, or are scams. This repo uses only official open-source
   libraries (`@solana/web3.js`, `@solana/spl-token`) + manual Metaplex
   metadata instruction.

## Windows setup (owner laptop)

Only Node.js + Git are needed. **No Rust, Cargo, WSL, or Solana CLI required**
(the TypeScript SDK does everything).

1. Install Node.js LTS (≥18.17) from nodejs.org and Git from git-scm.com.
2. `git clone <repo>` then `cd aime-platform && npm install`
3. `npm run token:estimate` — exact live cost, read-only.
4. `npm run token:wallet` — creates `keys/owner-keypair.json` **locally**
   (gitignored). Back it up offline. Import into Phantom/Solflare if desired.
   Never share the file, private key, or recovery phrase with anyone —
   including Muse, "support", or sponsor.
5. Fund fee-payer (owner wallet, or sponsor) with ≥0.005 SOL.
6. Dry run: `npm run token:create` (builds + simulates, broadcasts nothing).
7. Deploy only after final approval of supply/allocations:
   `set AIME_MAINNET_APPROVED=yes` (cmd) / `$env:AIME_MAINNET_APPROVED="yes"`
   (PowerShell), then `npm run token:create -- --execute`.
8. Verify: `npm run token:verify -- <MINT_ADDRESS>` and Solana Explorer.
   Deployment report (mint, signatures) is written to
   `token-deployment-report.json` only after real execution.

## Authority & revocation consequences

- **Mint authority (owner):** can create more supply. Revoking it makes
  supply permanently fixed (good for trust) but then no future minting ever —
  only revoke after full supply is minted and owner approves.
- **Freeze authority (owner):** can freeze token accounts. Revoking removes
  that power permanently (often expected by holders/exchanges).
- **Metadata update authority (owner):** can change name/logo/URI. Revoking
  (making immutable) locks branding forever.
- Never revoke anything without explaining + explicit owner approval.
- Multisig treasury (e.g. Squads) is the recommended next step before
  holding meaningful value; single-key treasury is a risk to retire early.

## Security rules

- Keypairs live only in gitignored `keys/` on the owner's machine.
- Scripts refuse non-mainnet RPC (genesis check), check balance, simulate
  before broadcast, and refuse `--execute` without approval env.
- Points ≠ tokens; no price/listing/profit claims until real.
- India/global legal, tax, KYC/AML and eligibility review is required before
  public distribution or any sale — this code is not legal advice.

## Status

- ✅ Infrastructure built + tested (config, estimate, wallet, create w/
  simulation + gates, verify, metadata JSON).
- ⏳ Pending: funding ≥0.01339825 SOL (recommend 0.02), owner approval of
  final supply/allocations, then `--execute` deployment.
- ❌ Not deployed: no mint address exists yet. Do not share any "AIME mint"
  address until the deployment report exists.
