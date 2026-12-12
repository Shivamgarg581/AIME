# Advertisement integration

Providers are modular (`src/lib/ads/providers.ts`): Monetag, AdsGram,
direct sponsor, offerwall. A provider is live only when its ids/secrets are
configured; otherwise the UI says so and **no reward is simulated**
(`AIME_DEV_MOCK_ADS` is dev-only and hard-off in production).

## Reward flow (server-verified)
1. User watches a rewarded ad in the Mini App (provider SDK).
2. Provider calls `POST /api/ads/postback/<provider>` server-to-server with
   `transactionId`, `userId`, `points`, `status=completed`, `signature`.
3. Server verifies the HMAC signature with the provider secret, caps points,
   then `record_ad_event` RPC enforces unique provider event id, cooldown
   and daily cap before crediting the append-only ledger.

## Onboarding a provider
1. Create the Monetag/AdsGram account, register the Mini App, get zone/block id.
2. Put public id + postback secret in env (see `.env.example`).
3. If the provider's signature scheme differs from the default
   HMAC-SHA256(`${eventId}.${userId}.${rewardPoints}`), adjust that
   provider's `verifyPostback` to its official docs — do not skip verification.
4. Only use placements where incentivized traffic is explicitly permitted.
   Never generate artificial impressions/clicks.

## Revenue
Ad revenue enters the economy only when **settled**: admin records it in
`/admin/revenue`, allocation (default 50/25/15/10) is snapshotted at
settlement, and the community share funds `reward_reserves`.
