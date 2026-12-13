# AIME Launch Management Plan

*Written 13 December 2026. Owner: Shivam (India). Budget: ₹0 ongoing.*

## 0. Where AIME actually stands today

| Item | Status |
|---|---|
| Token | **Created** on Solana Mainnet. Mint `HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9`, Token-2022 (metadata only), supply 1,000,000,000, 9 decimals, treasury ATA `2veenWRsFft3NwtHLxrDxLqCdmpAyHTyjkSH2CAtC5DM`, mint/freeze/metadata authorities = owner Phantom `6cobVQNAS3hZEEKCYsA2Kv9KfAw6HdsShq8Whix4sDUf`. ~0.0169 SOL remains in owner wallet. |
| Bot + Mini App | Live: @OfficialAimeBot ("AIME AIRDROP \| Earn Points"), Mini App `t.me/OfficialAimeBot/app`, website https://aimecrypto.vercel.app. Designer UI, 15 games, tasks, referrals, ledger, admin, sponsor page, privacy/terms deployed. |
| Ads | Monetag zone 12477738 integrated (rewarded interstitial + popup + in-app). **Postback URL paste in Monetag dashboard unconfirmed; real ad point-credit untested.** AdsGram not yet set up. |
| Revenue / users | ₹0 settled revenue, no real user base yet. This is day zero, not a launched product with traction. |
| Liquidity / market | **None.** No pool, no price, no trading. AIME cannot be bought or sold anywhere today. |

### The one rule that governs everything

**Rewards from real settled revenue, shared by points, ever.** Not to users, not in the bot, not in the channel, not to sponsors. Rewards come only from real settled revenue (ad payouts actually received, sponsor money actually received), shared pro-rata by points. Points are not money and not crypto. Any message that says "fixed reward", "fixed income", "100x", or a token price target is forbidden — it is also the fastest way to get the bot reported, the ad accounts banned, and (in India) legal trouble. The honest pitch is the product: *earn points daily, rewards funded by real revenue, transparent ledger.*

---

## 1. First 7 days — make it actually work before promoting

Promotion before these are done wastes the only free attention AIME will get.

1. **Confirm Monetag postback** in the Monetag dashboard (exact URL already prepared; secret copied from Vercel by owner). Then owner watches one rewarded ad in the Mini App and verifies **15 points** credit server-side. Until this passes, ads earn nothing and users earn nothing from ads — do not announce "earn from ads".
2. **Full bot test**: `/start` (sticker + animated welcome + buttons), `/earn`, `/play`, `/airdrop`, `/invite`, `/help`, `/admin` sign-in link; Mini App onboarding completes; check-in, one task, one game score, referral link + QR, wallet-address save. Log every failure, fix, retest.
3. **Create the official channel + group** (owner creates them; see §4) and wire them into bot tasks and website footer.
4. **Seed the first task set** (see §6): join channel, join group, daily check-in, play a game, invite 1 friend, watch ad. Every task must be verifiable server-side — no "honour system" tasks that pay points for nothing.
5. **Publish the rules page** (already in privacy/terms): points ≠ money, rewards only from settled revenue, anti-bot policy, season dates only when real.
6. **Sponsor page stays honest**: campaign funded/closed for deployment; a new "Season 1 sponsor" ask only with clear terms (voluntary, no ownership, no returns promised).

Exit criteria for week 1: a stranger can open the bot, finish onboarding, earn points from at least 3 real actions, see them in the ledger, and invite a friend — with zero manual help.

## 2. Ads revenue — Monetag + AdsGram

### Monetag (already integrated)
- Rewarded interstitial/popup CPM starts ~$2 globally; **India-heavy traffic earns materially less** (plan on $0.50–$1.50 effective CPM until real data says otherwise).
- Minimum payout **$5** (PayPal/Skrill/WebMoney), paid biweekly (4th/19th). Crypto payout minimum is higher (~$100 per AdsGram's comparison), so PayPal is the realistic first route — owner needs a working PayPal that can receive and convert in India (KYC, effectively 18+).
- Math to first $5: ~2,500 rewarded impressions at $2 CPM, 5,000 at $1, 10,000 at $0.50. At 5 ad views/user/day that is 10 daily users → 50–200 days; 100 daily users → 5–20 days; plus payout cycle. **First ad money is weeks-to-months away, not days.** Say so internally; never promise users a date.
- Keep caps (60s cooldown, 30/day) — they protect the account from invalid-traffic bans. Never click own ads, never ask users to click ads "to support us" in a way that violates Monetag policy; rewarded ads are fine because the user chooses to watch for points.

### AdsGram (add in week 2–3)
- Telegram-native network: Reward / Interstitial / Task formats for Mini Apps, channels, bots. CPM varies by geography (~0.5–1.5 USDT examples in their docs).
- Payout: **10 USDT minimum once a month (1st–5th)**, 100 USDT any other day, USDT on TON, 1–3 business days. Owner needs a TON wallet ready before first withdrawal.
- Why add it: second revenue source, Telegram-channel ad posts (monetises the channel itself), task ads that fit the Earn hub. Integration already stubbed in code (provider abstraction + postback route); needs owner account + block ID + postback setup.
- Run Monetag and AdsGram side by side, compare real eCPM by format after ~1,000 impressions each, then weight the better payer. Do not stack interstitials so aggressively that users quit — retention is worth more than one extra impression.

### Revenue handling (non-negotiable)
- Allocation on **settled** revenue only: 50% community reserve / 25% business / 15% operations / 10% security, recorded in admin at settlement.
- Estimated/pending ad revenue is shown as *estimated*, never distributed.
- Every payout in/out recorded with date, amount, source. This ledger is the trust product; publish season totals in the channel.

## 3. Sponsor / advertiser outreach

Realistic targets at zero budget and zero users: **small, relevant, and honest**. Nobody sponsors an empty bot for reach; early sponsors buy goodwill, a founding-sponsor credit, and a cheap experiment.

**Who to approach (in order):**
1. Small Solana/Telegram project owners who already run Mini Apps or channels and want task-based promotion (join channel, try bot, follow X). AIME's advertiser portal already accepts campaign submissions — that is the product.
2. Indian crypto/Telegram community admins (Superteam India community, Solana India groups) — ask for a shoutout or a small sponsored task, not money first. Proof of work (live bot, real token, transparent rules) is the pitch.
3. Micro-businesses that want Telegram traffic (small tools, games, channels). Price early campaigns tiny (e.g. ₹500–₹2,000 test) or free-for-feedback for the first 2–3, in exchange for a testimonial.

**The offer (one page, keep it truthful):**
- Sponsored task in Earn hub (verified completion), channel post, bot announcement.
- Report after campaign: real completions, real clicks — never inflated numbers.
- Payment to owner directly; sponsor gets **no token allocation promise, no ownership, no returns**. If a sponsor wants tokens, that is a separate, later, legal-reviewed conversation — not now.

**Outreach cadence:** 5 personalised messages/day maximum, no mass spam, no posting in groups that ban promotion. Track every outreach in a simple sheet: who, date, reply, result. Expect most to ignore; 1 reply in 20 is normal.

**Never:** paid backlink farms, fake sponsor logos, "partnership" announcements that aren't real, selling user data, promising a sponsor user counts AIME doesn't have.

## 4. Bot, channel, group management

**Structure (owner creates, Muse manages content/ops):**
- **Channel** (announcements only): launch post, season updates, revenue transparency posts, task drops, maintenance notices. 2–4 posts/week. No price talk, no earnings promises.
- **Group** (community): linked to channel, slow-mode on, anti-spam bot (e.g. Rose/Combot free tier), rules pinned: no DM scams ("admin will never DM you first"), no seed phrase/OTP ever, no ref-link spam, English/Hinglish both fine.
- **Bot**: @OfficialAimeBot remains the product. Commands already set. Add channel/group join tasks with membership verification via Bot API (`getChatMember`) — bot must be admin in both.

**Daily ops (15–30 min):**
- Check bot errors / Vercel logs, Supabase health, ad postback credits.
- Answer group questions; remove scam links immediately.
- One engaging post or poll (governance poll already built) — consistency beats volume.

**Weekly:** channel transparency post (users, points issued, ad revenue estimated vs settled, season progress). Even when numbers are small — especially when numbers are small. That honesty is the brand.

**Safety:** owner Telegram account with 2FA; bot token never shared; admin sign-in links never forwarded; terminate old Telegram Web sessions; channel/group ownership stays with owner account only.

## 5. User growth — legitimate only

No fake users, no bought members, no bots, no spam, no fake statistics. They poison ad accounts (invalid traffic = bans) and destroy the one asset AIME has: trust.

**Channels that work at ₹0:**
1. **Referrals** (built): invite link + QR, reward both sides in points, anti-self-referral already in code. This is the main engine — make the invite screen impossible to miss.
2. **Owner's existing assets**: Talk-to-someone site, Study Buddy Finder, Daily Tools India, Instagram @dilkibaatein.edits — cross-promote where audience fits, one honest post each, not spam.
3. **Telegram directories & Mini App catalogs**: submit to free Mini App listings (Telegram's own discovery, third-party catalogs). Free, slow, real.
4. **Community presence**: be genuinely helpful in Solana India / Superteam / Telegram Mini App builder groups; share build-in-public updates (token created, first 100 users, first $5) — builders respect shipped work.
5. **Content**: short build-in-public posts (X/Telegram) — "Day 1: token live, 0 users, here's the plan". No hype, no price talk.
6. **Partner tasks**: swap tasks with other small Mini Apps (their users do a task in AIME, AIME users do one there). Free, targeted, measurable.

**Targets (honest):** 100 real users in month 1 is a good result; 1,000 by month 3 requires referrals + one partner swap working. Anyone promising 10,000 users fast at ₹0 is selling bots.

**Retention > acquisition:** daily check-in streak, weekly leaderboard reset, new task/game rotation, season countdown. A user who returns daily is worth 20 one-time joins for ad revenue.

## 6. Tasks, games, rewards economy

**Points issuance budget:** points are claims on future settled revenue, so issuance must stay sane relative to expected revenue. Rules:
- Daily check-in: small fixed points + streak bonus (already built).
- Rewarded ad: 15 points (already set) — the only action that directly produces revenue; it should be among the best-paying daily actions.
- Tasks: one-time (join channel/group, save wallet) pay more; repeatable tasks pay less and have cooldowns/caps.
- Games (15 built): points for playing + score tiers, daily cap per game, server-validated scores. Games are retention, not income — cap them so farming games doesn't dilute ad earners.
- Referrals: pay on referee's first real action (not just join), cap per day, claw back on detected fraud.

**Anti-abuse:** Telegram-ID-based accounts, rate limits, cooldowns, caps, referral fraud checks, admin fraud/audit logs (built). Review top earners weekly; ban multi-account farmers publicly (channel post) — visible enforcement builds trust.

**Rewards distribution:** when settled revenue exists, distribute pro-rata by eligible points at season end (claim-based; recipient pays own ATA rent ~0.0015 SOL if paid in AIME, so batch claims and set a minimum claim threshold so rent doesn't eat small rewards). Until revenue exists, the estimator shows ₹0 — honestly.

## 7. Airdrop season design

- **Season 1** (Genesis, already seeded as planned/undated): do not announce dates until the platform works and at least the first revenue is in sight. A season with no end date is fine; a missed promised date is not.
- Eligibility: points threshold + wallet linked + at least N active days (rewards real users, not one-day farmers). Publish rules before season starts, don't change them mid-season except to fix abuse (announced publicly with reason).
- Allocation: token allocation percentages in code are **unapproved placeholders** — owner must approve final allocation (community airdrop / future rewards / treasury / development / founder / partnerships / liquidity) before publishing any numbers. Do not publish the placeholder split as fact.
- Distribution: snapshot → allocations table (built) → claim window (e.g. 30 days) → unclaimed returns to community reserve. Publish snapshot totals and claim stats.
- Extending a season: only with a public reason in the channel, before the end date, never silently.

## 8. Token visibility, liquidity, listings — the honest picture

**Now (free):**
- Solana Explorer + Solscan already show name/symbol/logo from native metadata. Verify logo renders; keep metadata URI (aimecrypto.vercel.app/token-metadata.json) permanently live — if the site dies, the logo dies. Long-term, pin metadata/logo to IPFS/Arweave.
- Website + bot + channel link the mint address and explorer links everywhere. That is the anti-scam defence: one official mint, published in three places.

**Liquidity (not yet, and not cheap):**
- Raydium CPMM pool creation: **0.15 SOL creation fee + ~0.04 SOL rent ≈ 0.19 SOL** before any liquidity deposit (Raydium docs, checked Dec 2026). CLMM is rent-only (~0.10–0.16 SOL) but needs active range management. AIME's metadata-only Token-2022 is accepted by CPMM/CLMM.
- Creation cost is the small part. A pool with, say, 0.5 SOL of liquidity has violent price swings and >30% round-trip loss on a $500 trade — Jupiter's routability test (buy $500, sell back, lose <30%) would fail, so it wouldn't route properly anyway. Meaningful liquidity is **thousands of dollars** (strict-list guidance: $5,000–$25,000 locked). At ₹0 budget this is months away and must come from revenue/sponsors, not owner savings.
- **Do not** create a dust pool "just to have a price". A fake-looking price invites scam accusations and snipers, and locking/burning LP decisions are irreversible. Sequence: users → revenue → sponsor/treasury SOL → pool with locked LP → then visibility pushes.
- Mint/freeze authorities: currently owner-held. Revoking them is a trust signal Jupiter/explorers weight positively, but it is **irreversible** and removes the ability to mint future reward supply or freeze abusive accounts. Decide deliberately with owner approval later (e.g. before any liquidity launch), never as a rushed checkbox. Note: if mint authority is revoked, all future rewards must come from the existing 1B treasury — plan allocation first.

**Listings reality:**
- Jupiter: permissionless routing once a real pool exists; strict/verified list needs real liquidity, locked LP, community, metadata, review — a later milestone, not a launch task.
- DexScreener/Birdeye: appear automatically once a pool trades; enhanced info/logo claims are optional paid extras — skip until revenue.
- CoinGecko/CoinMarketCap: need sustained real volume (tens of thousands $/day) — not a year-1 target. CEX listings: driven by traction, liquidity, legal review, and usually large fees — do not pay any "listing agent"; that is a common scam.
- Anyone DMing offering listings, market making, or "paid trending" for a fee is almost certainly a scam. Ignore.

## 9. Weekly management checklist

**Daily (15–30 min)**
- [ ] Bot up? `/start` test, Mini App opens, no error banner
- [ ] Ad credits landing? (postback events vs points issued)
- [ ] Group moderation: scams removed, questions answered
- [ ] One post/poll or task drop (channel or group)

**Weekly (1–2 hours)**
- [ ] Transparency post: users, DAU, points issued, ad revenue est. vs settled, season status
- [ ] Top-earner / fraud review; bans if needed
- [ ] Task rotation: retire stale tasks, add 2–3 new (partner/sponsor tasks first)
- [ ] Outreach: 10–20 sponsor/partner messages sent, sheet updated
- [ ] Referral funnel check: invites sent → joins → first action; fix the weakest step
- [ ] Backup check: Supabase data, env vars list, bot token location (owner only)
- [ ] Costs review: still ₹0? Vercel/Supabase free tiers within limits?

**Monthly**
- [ ] Revenue settlement: record allocations 50/25/15/10, publish totals
- [ ] AdsGram/Monetag eCPM comparison; adjust format weights and point rates
- [ ] Season review: extend/close with public reason; snapshot if closing
- [ ] Liquidity readiness check: treasury SOL vs pool cost (~0.19 SOL + deposit); only proceed when deposit is meaningful
- [ ] Security: rotate secrets if exposed, review admin access, 2FA everywhere

## 10. Risks & compliance

- **Earnings claims:** the biggest risk. Rewards from real revenue/fixed/assured rewards anywhere — bot, channel, group, website, sponsor decks, DMs. "Rewards from real revenue, pro-rata by points, amounts vary and may be zero" is the only approved framing.
- **India:** crypto gains taxed (30% + 1% TDS on transfers), VDA rules apply; receiving ad revenue via PayPal/USDT has FEMA/tax reporting implications. Owner should keep records of every receipt and take local CA advice before amounts grow. Age/KYC limits on exchanges and PayPal are real — never use someone else's account/documents.
- **Platform risk:** Telegram can restrict bots that spam or mislead; ad networks ban invalid traffic (self-clicks, incentivised clicks outside rewarded formats, bot traffic). One ban can zero revenue — protect accounts over short-term points.
- **Scam impersonation:** fake AIME bots/channels/tokens will appear if AIME grows. Publish official links + mint in bot, channel, website; repeat "admin never DMs first, never asks seed phrase/OTP/deposit".
- **Key risk:** owner Phantom holds all authorities + 1B treasury. Recovery phrase offline, never photographed/shared; consider a separate treasury wallet + hardware wallet when value becomes real. Loss of this wallet = loss of the project.
- **Free-tier risk:** Vercel Hobby + Supabase free limits; deployment needs owner-authored commits (known constraint). Plan migration triggers (traffic/revenue thresholds) before hitting walls.
- **Token risk:** no liquidity = no market value today. Never tell users AIME "is worth" anything until a real market exists, and even then never promise future value.

## 11. 90-day roadmap (honest)

| When | Milestone |
|---|---|
| Week 1 | Monetag postback verified, full bot test passed, channel+group live, first tasks seeded |
| Weeks 2–4 | AdsGram live, referral push, directory submissions, first partner task swap, 100 real users target |
| Month 2 | First ad payout target ($5 Monetag / 10 USDT AdsGram), first sponsor/partner campaign, Season 1 rules published with dates |
| Month 3 | Season 1 snapshot + first revenue-funded distribution (size depends entirely on real revenue), allocation approved & published, liquidity decision based on treasury |

If revenue is still ₹0 at day 90, the honest move is to say so publicly, keep points valid, extend the season with reasons, and fix growth — not to invent rewards. Trust compounds; hype doesn't.

---

*Sources checked 13 Dec 2026: Raydium fee-comparison docs (CPMM creation ~0.19 SOL total), Jupiter docs (permissionless routing, $500 round-trip liquidity test), AdsGram publisher docs (10 USDT 1st–5th / 100 USDT otherwise, CPM by geography), Monetag terms from project research ($5 e-wallet minimum, biweekly). Fees and thresholds change — re-verify before spending or promising anything.*
