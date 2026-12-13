# AIME review-branch QA report — 13 December 2026

Changes were committed only to `audit/launch-security-ui-2026-12-13`. No SOL spent or blockchain transaction sent.

## Repairs completed in code
- Reject spoofed Telegram webhook updates without the configured secret; only issue owner sign-in links in direct messages.
- Make wallet signature challenges single-use.
- Disable duplicate AIME token creation via API and legacy CLI; hide old creation and Tx2 resume controls.
- Correct obsolete Devnet/no-token language in wallet, airdrop, bot, admin, transparency and README.
- Close token-creation sponsorship campaign independent of current wallet balance.
- Display the approved 50/20/10/10/5/5 **token allocation plan** separately from the revenue-share policy.
- Add premium responsive homepage, public /tokenomics page, responsive navigation, accessible focus and reduced-motion styles.
- Add CI with dependency installation, typecheck, unit tests and production build.

## What CI cannot confirm
1. Real Telegram login, onboarding or BotFather webhook settings.
2. Real Monetag `valued` postback and exactly-once +15 credit.
3. Production Supabase migrations, user-level permissions and concurrent RPC transactions.
4. On-chain mint supply, owner/treasury addresses and freeze/mint authorities.
5. Actual market price, liquidity, exchange index, or token claims.
6. End-user mobile browser experience and platform policies.

## Required acceptance checks
- GitHub Actions passes; Vercel preview is READY.
- Confirm the Telegram webhook secret matches the configured Bot API webhook.
- Test a real Telegram onboarding, check-in, rewarded ad, game, referral and wallet message signature.
- Confirm invalid/missing webhook secret rejected, admin sign-in only from private chat and wallet challenge replay rejected.
- Confirm no duplicate mint / Tx2 controls are exposed.
- Independently verify Mainnet mint/supply/authorities on a trusted RPC.
- Merge only after review; verify production once deployed.
