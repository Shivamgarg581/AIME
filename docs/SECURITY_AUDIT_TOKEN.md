# AIME Token Security Audit — 12 December 2026

Scope: `scripts/token/*`, `src/app/api/admin/token/route.ts`,
`src/app/api/sponsor/route.ts`, `src/app/sponsor/page.tsx`.
No mainnet transaction was broadcast during this audit. No private key
was generated, read, or stored by the auditor.

## Gates (create-token.ts) — PASS

- Broadcast requires BOTH `--execute` flag AND env
  `AIME_MAINNET_APPROVED=yes`; either alone refuses. Default is dry-run.
- RPC genesis hash must equal mainnet
  (`5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d`) or it refuses —
  a devnet/testnet RPC cannot be used by accident.
- Fee-payer balance is checked against exact rent + fees before any
  signing; insufficient funds exits with nothing sent.
- Simulation before broadcast: Tx1 simulated, Tx2 simulated (dry-run
  Tx2 failure due to missing mint is reported, not hidden; with
  `--execute` Tx1 failure aborts). After Tx1 confirms, Tx2 is
  re-simulated and must pass before broadcast.
- FIXED in this audit: Tx1 is now re-simulated with a fresh blockhash
  immediately before broadcast (stale simulation blockhash risk).

## Fee-payer separation — PASS

- Owner keypair = mint authority + freeze authority + metadata update
  authority + metadata pointer authority + treasury ATA owner.
- Optional sponsor fee-payer (`FEE_PAYER_KEYPAIR`) only pays rent/fees
  and signs as payer; it receives no authority and cannot mint, freeze,
  or change metadata. Sponsor page states this publicly, plus: voluntary
  sponsorship, no token return promised.

## Extensions / permissions — PASS

- Only Metadata Pointer + native Token Metadata are initialized.
  No transfer fee, transfer hook, permanent delegate, non-transferable,
  confidential transfer, default account state, mint close authority,
  interest-bearing, scaled UI amount, or pausable extension.
- `verify.ts` now (FIXED in this audit) refuses non-mainnet RPC and
  prints PASS/FAIL for extension allowlist and decimals vs config.

## Key handling — PASS with fixes

- `create-wallet.ts` runs locally only, refuses overwrite, writes
  mode `0600`, prints public address only. `keys/`, `*-keypair.json`
  are gitignored. No script logs secret material.
- FIXED: `loadKeypair` now validates every byte is an integer 0–255
  (previously `Uint8Array.from` silently wrapped out-of-range values).
- Remaining owner responsibility: offline backup of the keypair file;
  never share it or any recovery phrase with anyone, including Muse.

## Estimate exactness — PASS with fix

- `estimate.ts` reads rent live from mainnet RPC for the exact mint
  size (375 B incl. metadata) and ATA size (170 B).
- FIXED: non-mainnet RPC now refuses instead of warning, so a devnet
  rent figure can never be presented as the exact mainnet cost.
- Exact cost verified 12 Dec 2026: mint rent 1,295,225 + ATA rent
  767,350 + fees 25,000 = **2,087,575 lamports = 0.002087575 SOL**.
  Funding target 0.005 SOL covers it with buffer. No protocol fee.

## APIs — PASS

- Admin token API: `requireAdmin()` server-side (Telegram allowlist or
  admin role), read-only, cannot broadcast. Funding figures come from
  real DB rows only: Monetag `estimated_price` sums (labelled pending/
  estimated) + `revenue_transactions` with status `settled` in USD.
  No fabricated numbers; DB failure returns `funding: null`.
- Sponsor API: public, read-only. Address only from
  `NEXT_PUBLIC_AIME_FUNDING_ADDRESS`, validated as a Solana public key;
  empty/invalid shows "coming soon" and never invents an address.
  Balance read live from mainnet RPC after genesis check; RPC failure
  returns `balanceLamports: null` (unknown), never an estimate.
  No user input is accepted, so no injection surface.

## Residual risks (accepted, documented)

- If Tx1 confirms and Tx2 then fails, the mint exists with zero supply;
  script prints recovery instructions. Supply can still be minted by
  the owner afterwards; no funds are lost beyond rent/fees.
- Freeze authority remains with owner until owner explicitly approves
  revocation; same for mint/metadata authorities. Revocation is
  irreversible and is NOT part of deployment.
- Public RPC rate limits may delay balance display; sponsor page shows
  unknown rather than stale/fake progress.
