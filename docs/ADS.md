# Ads — Monetag (sole provider, zone 12477738)

AdsGram is removed from active code (history preserved in DB/migrations).

## SDK (in <head>, src/app/layout.tsx)
`<script src="//libtl.com/sdk.js" data-zone="12477738" data-sdk="show_12477738" />`

## Formats
- Rewarded interstitial: `show_12477738({ ymid, requestVar })`
- Rewarded popup: `show_12477738('pop')` (fallback when interstitial has no fill)
- In-app interstitial: `show_12477738({ type: 'inApp', inAppSettings: { frequency: 2, capping: 0.1, interval: 30, timeout: 5, everyPage: false } })`

## Postback URL (set in Monetag dashboard)
`https://aimecrypto.vercel.app/api/ads/postback/monetag?ymid={ymid}&reward_event_type={reward_event_type}&zone_id={zone_id}&secret=<secret>`
Same secret value in Vercel `MONETAG_POSTBACK_SECRET`. Never ship it to clients.

## How crediting works (no fake credit)
AIME credits 15 PTS only when: `reward_event_type=valued` AND secret matches
AND `ymid=<userUuid>.<intentId>` matches a pending ad intent (created by the
authenticated client just before the ad, 15-min TTL) atomically consumed AND
`record_ad_event` passes cooldown (60s) / daily cap. Non-valued events and
replayed postbacks credit nothing. Client promise resolution never credits.

Daily design target: 10 voluntary opportunities; mission milestones 1/3/5/10
(progress only, no bonus until policy confirmed).

Admin: /admin/system — Monetag config/stats/diagnostics + emergency stop.
