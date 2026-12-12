# AIME Mainnet Deployment Preview — Final Approval Pending

Prepared 12 December 2026. **Nothing has been broadcast. No mint exists.**
Owner budget ₹0. Broadcast requires Shivam's explicit final approval
plus funding. Standard switch to Token-2022 was approved 12 Dec 2026;
supply finalization and broadcast were NOT approved yet.

## Proposed token configuration

| Item | Value |
|---|---|
| Name / Symbol | AIME / AIME |
| Blockchain | Solana Mainnet |
| Standard | Token-2022 (Metadata Pointer + native Token Metadata only) |
| Proposed supply | 1,000,000,000 AIME (**not finalized**) |
| Decimals | 9 |
| Extensions disabled | Transfer fee, transfer hook, permanent delegate, all others |
| Metadata URI | https://aimecrypto.vercel.app/token-metadata.json |
| Logo | https://aimecrypto.vercel.app/designer/aime-coin.png |

## Authorities & treasury (owner wallet TBD)

- Owner wallet: **TBD** — Shivam creates it locally
  (`npm run token:wallet` on his own machine) and shares only the
  **public address**. That address becomes the sponsorship receiving
  address (`NEXT_PUBLIC_AIME_FUNDING_ADDRESS`) and fee-payer, unless a
  separate sponsor fee-payer is used.
- Mint authority: owner wallet
- Freeze authority: owner wallet (revoke later only with approval)
- Metadata update + pointer authority: owner wallet
- Treasury: associated token account derived from owner wallet + new
  mint (exact address printed by the script at deployment; full supply
  minted there). A sponsor fee-payer gets none of these.

## Exact cost (live mainnet RPC, 12 Dec 2026)

| Item | Lamports | SOL |
|---|---|---|
| Mint rent (375 B incl. native metadata) | 1,295,225 | 0.001295225 |
| Treasury ATA rent (170 B) | 767,350 | 0.00076735 |
| Transaction fees (5 signatures) | 25,000 | 0.000025 |
| Protocol fee | 0 | 0 |
| **Total** | **2,087,575** | **0.002087575** |

Funding target: **0.005 SOL** (buffer for fee variance). Re-run
`npm run token:estimate` immediately before deployment to re-verify.

## Transaction preview

**Tx1 — create mint + metadata** (signers: fee-payer, mint keypair, owner)
1. System create account: 375 B, rent 1,295,225 lamports, Token-2022 program
2. Initialize Metadata Pointer (authority = owner, metadata = mint itself)
3. Initialize Mint (decimals 9, mint authority = owner, freeze authority = owner)
4. Initialize native Token Metadata (name AIME, symbol AIME, URI above,
   update authority = owner)

**Tx2 — treasury + supply** (signers: fee-payer, owner)
1. Create treasury ATA (owner = owner wallet, Token-2022)
2. Mint full proposed supply to treasury ATA

Both transactions are simulated first; Tx1 is re-simulated with a fresh
blockhash before broadcast, Tx2 re-simulated after Tx1 confirms.
Gates: `--execute` + `AIME_MAINNET_APPROVED=yes` + mainnet genesis check
+ balance check. Deployment report JSON (mint, treasury, signatures,
Explorer link) is written only after real execution.

## Post-deployment verification

1. `npm run token:verify -- <MINT_ADDRESS>` — mainnet genesis check,
   Token-2022 program, decimals PASS, extension allowlist PASS,
   supply, authorities, native metadata.
2. Solana Explorer: `https://explorer.solana.com/address/<MINT>`
3. Solscan: `https://solscan.io/token/<MINT>`
4. Phantom + Solflare: import/watch mint, confirm name AIME, symbol
   AIME, logo, balance in treasury.
5. Set `NEXT_PUBLIC_AIME_MINT_ADDRESS=<MINT>` in Vercel and redeploy;
   admin token dashboard then shows the real mint + Explorer link.
6. Publish mint address on website/bot only after steps 1–4 pass.
   Distribution/airdrop stays locked until separate allocation approval.

## Shivam approval checklist

- [ ] Owner wallet created locally, public address shared, keypair backed up offline
- [ ] Funding ≥ 0.005 SOL received (sponsor page progress / Monetag revenue)
- [ ] Final supply approved (proposed 1,000,000,000) and allocations approved
- [ ] Exact cost re-verified with `npm run token:estimate`
- [ ] Explicit final approval to broadcast given
- [ ] Deployment run locally by owner with approval env; report saved
- [ ] Post-deployment verification steps 1–5 completed
