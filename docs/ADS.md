# Advertisement integration

Providers are modular (`src/lib/ads/providers.ts`): Monetag, AdsGram,
direct sponsor, offerwall. A provider is live only when its ids/secrets are
configured **and** its `ad_providers` row + rewarded `ad_placements` row are
active in the database; otherwise the UI says so and **no reward is
simulated** (`AIME_DEV_MOCK_ADS` is dev-only and hard-off in production).

## Monetag (Telegram Mini App: rewarded interstitial + rewarded popup + in-app interstitial) — zone 12477738

Implemented per Monetag's official docs
(https://docs.monetag.com/docs/ad-integration/rewarded-interstitial/,
https://docs.monetag.com/docs/postbacks/,
https://docs.monetag.com/docs/postbacks/macroses/):

1. **SDK tag in `<head>`** — the root layout renders, only when
   `NEXT_PUBLIC_MONETAG_ZONE_ID` is set:
   ```html
   <script src='//libtl.com/sdk.js' data-zone='12477738' data-sdk='show_12477738'></script>
   ```
2. **Show function** — `src/components/AdReward.tsx` preloads then shows:
   ```js
   const ymid = `${userId}.${crypto.randomUUID()}`; // unique per ad show
   await show_12477738({ type: 'preload', ymid, requestVar: 'rewarded_ad_center' });
   const result = await show_12477738({ ymid, requestVar: 'rewarded_ad_center' });
   ```
   The frontend result is UI-only; points credit **only** from the server
   postback below.
   - **Rewarded Popup** — second button in the Monetag card on
     `/app/earn/ads`. Per Monetag docs it supports the same attribution in
     object form (the `show_12477738('pop')` shorthand cannot carry ymid):
     `show_12477738({ type: 'pop', ymid, requestVar: 'rewarded_popup' })`.
     Same postback, same valued-only 15-point credit, same caps/cooldown.
   - **In-App Interstitial** (non-rewarded, revenue only, no points
     promise) — one automatic SDK session inside the Mini App shell only
     (not onboarding, website, admin or advertiser), policy in
     `src/lib/ads/inapp.ts`:
     `show_12477738({ type: 'inApp', inAppSettings: { frequency: 8,
     capping: 2, interval: 900, timeout: 15, everyPage: false } })` —
     first ad ~15s after the session starts, then every 15 minutes, max
     8 per 2 hours. Session start waits until Telegram sign-in settles
     (never blocks login), is deferred while the user is in active play
     (`/app/play*`, incl. Tap & Earn) or on the rewarded Ad Center, and
     cannot restart within 15 minutes of the previous session start, so
     reloading cannot farm a fresh first ad. Repeated `inApp` calls are
     ignored by the SDK, so the session starts exactly once per page
     load; once running, the SDK owns the timing (it cannot be paused
     mid-game — the 15-minute interval is the guard). No ymid is passed
     and the postback parser refuses in-app events, so these ads never
     credit points.
3. **Postback** — Monetag sends a **GET** to the URL configured in its
   dashboard, macros substituted. Monetag does **not** HMAC-sign postbacks;
   authentication is the `secret` token embedded in that URL (stored only in
   Monetag, never sent to the app). Only `reward_event_type=valued` events
   credit; impression/click/retries repeat the same `ymid`, which is used as
   the unique provider event id, so crediting is idempotent (one reward per
   ymid). Cooldown + daily cap are enforced by the `record_ad_event` RPC.

### Owner setup (Monetag dashboard + Vercel)

1. Vercel env vars (Production), then redeploy:
   - `NEXT_PUBLIC_MONETAG_ZONE_ID=12477738`
   - `MONETAG_POSTBACK_SECRET=<long random letters/digits>` (e.g. `openssl rand -hex 24`)
2. In the Monetag SSP, open the main SDK zone **12477738** settings →
   **Postback URL**, paste exactly (replace the secret placeholder with the
   same value as `MONETAG_POSTBACK_SECRET`):
   ```
   https://aimecrypto.vercel.app/api/ads/postback/monetag?secret=YOUR_MONETAG_POSTBACK_SECRET&ymid={ymid}&event_type={event_type}&reward_event_type={reward_event_type}&zone_id={zone_id}&sub_zone_id={sub_zone_id}&request_var={request_var}&telegram_id={telegram_id}&estimated_price={estimated_price}
   ```
3. Activate the provider in the database (admin): `ad_providers` slug
   `monetag` → `is_active=true`, and its `monetag-rewarded` placement →
   `is_active=true` (reward points / cooldown / daily cap live on the
   placement row; seeded defaults 15 pts, 60s, 30/day).
4. Test inside Telegram via t.me/OfficialAimeBot/app → Earn → Ad Center.
   A valued ad credits after the postback arrives; `non_valued` events
   credit nothing and say so honestly.

## Other providers (AdsGram / direct sponsor / offerwall)

Reward flow (server-verified):
1. User watches a rewarded ad in the Mini App (provider SDK).
2. Provider calls `POST /api/ads/postback/<provider>` server-to-server with
   `transactionId`, `userId`, `points`, `status=completed`, `signature`.
3. Server verifies the HMAC-SHA256 signature
   (`${eventId}.${userId}.${rewardPoints}`) with the provider secret, caps
   points, then `record_ad_event` RPC enforces unique provider event id,
   cooldown and daily cap before crediting the append-only ledger.
   If a provider's official scheme differs, adjust its `verifyPostback` to
   its docs — do not skip verification.

Only use placements where incentivized traffic is explicitly permitted.
Never generate artificial impressions/clicks.

## Revenue
Ad revenue enters the economy only when **settled**: admin records it in
`/admin/revenue`, allocation (default 50/25/15/10) is snapshotted at
settlement, and the community share funds `reward_reserves`. Monetag's
per-event `estimated_price` is stored in ad-event metadata for reference
only — it is not settled revenue.
