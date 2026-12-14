# Ads — AdsGram (primary provider, platform 61298)

Monetag is discontinued and removed from active code (history preserved).

## Blocks (partner.adsgram.ai)
- Reward: `65492` · Interstitial: `int-65493` · Task: `task-65494`
- Env: `NEXT_PUBLIC_ADSGRAM_REWARD_BLOCK_ID`, `NEXT_PUBLIC_ADSGRAM_INTERSTITIAL_BLOCK_ID`,
  `NEXT_PUBLIC_ADSGRAM_TASK_BLOCK_ID`, `ADSGRAM_POSTBACK_SECRET` (server-only).

## Reward URL (set in AdsGram dashboard for Reward + Task blocks)
`https://aimecrypto.vercel.app/api/ads/postback/adsgram?userid=[userId]&secret=YOUR_SECRET`
Same secret value in Vercel `ADSGRAM_POSTBACK_SECRET`. Never ship it to clients.

## How crediting works (no fake credit)
AdsGram's callback is a GET with only the Telegram ID — no event id/signature.
AIME credits 15 PTS only when: secret matches AND a pending ad intent
(created by the authenticated client just before the ad, 15-min TTL) is
atomically consumed AND `record_ad_event` passes cooldown (60s) / daily cap.
Replayed callbacks find no pending intent and credit nothing.

## Formats
Reward (Watch & Earn, energy refill, game bonus), Interstitial (natural
navigation breaks, max 3/day, 5-min interval), Task (`<adsgram-task>` in
Earn Center). Daily design target: 10 voluntary opportunities; mission
milestones 1/3/5/10 (progress only, no bonus until policy confirmed).

Admin: /admin/system — AdsGram config/stats/diagnostics + emergency stop.
