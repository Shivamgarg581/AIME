/**
 * Monetag (sole ad provider, zone 12477738) — rewarded interstitial,
 * rewarded popup and in-app interstitial via //libtl.com/sdk.js
 * (data-zone=12477738, data-sdk=show_12477738).
 *
 * Client calls (per Monetag docs):
 *   show_12477738({ ymid, requestVar })  — rewarded interstitial
 *   show_12477738({type:'pop',ymid})     — rewarded popup
 *   show_12477738({ type: 'inApp', inAppSettings: {...} }) — in-app
 *
 * Points credit ONLY from the server postback
 * (GET /api/ads/postback/monetag) when ALL hold:
 *   1. reward_event_type === 'valued' (non-valued never credits),
 *   2. the postback carries our secret (MONETAG_POSTBACK_SECRET, set in
 *      the Monetag dashboard postback URL + server env only), and
 *   3. ymid = <userUuid>.<intentId> matches a pending ad intent created
 *      by our authenticated client immediately before showing the ad,
 *      atomically consumed (replay finds no pending intent, credits 0).
 * Client promise resolution alone never credits.
 */
export const MONETAG_ZONE_ID = "12477738";
export const MONETAG_SDK_URL = "//libtl.com/sdk.js";
export const MONETAG_SDK_NAME = `show_${MONETAG_ZONE_ID}`;
/** Fallback postback secret (owner-directed) accepted alongside env secret. */
export const MONETAG_FALLBACK_SECRET = "5b54550063ba63efa40fb5b88ad1fed6918be202";

/** Exact in-app interstitial settings directed by the owner. */
export const MONETAG_INAPP_SETTINGS = {
  frequency: 2,
  capping: 0.1,
  interval: 30,
  timeout: 5,
  everyPage: false,
} as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildYmid(userUuid: string, intentId: string): string {
  return `${userUuid}.${intentId}`;
}

export interface MonetagCallback {
  ymid: string;
  userUuid: string;
  intentId: string;
  rewardEventType: string;
  zoneId: string;
  secret: string;
}

export function parseMonetagCallback(params: URLSearchParams): MonetagCallback {
  const ymid = (params.get("ymid") ?? "").trim();
  const dot = ymid.indexOf(".");
  return {
    ymid,
    userUuid: dot > 0 ? ymid.slice(0, dot) : "",
    intentId: dot > 0 ? ymid.slice(dot + 1) : "",
    rewardEventType: (params.get("reward_event_type") ?? "").trim(), // never fall back to event_type (impression/click)
    zoneId: (params.get("zone_id") ?? params.get("zoneId") ?? "").trim(),
    secret: (params.get("secret") ?? "").trim(),
  };
}

export type MonetagDecision =
  | { action: "credit"; userUuid: string; intentId: string }
  | { action: "reject"; reason: "not_configured" | "bad_secret" }
  | { action: "ignore"; reason: "non_valued" | "invalid_ymid" | "wrong_zone" };

function secretMatches(given: string, expected: string): boolean {
  let diff = given.length ^ expected.length;
  for (let i = 0; i < Math.max(given.length, expected.length); i++)
    diff |= (given.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  return Boolean(given) && diff === 0;
}

export function decideMonetagCallback(
  cb: MonetagCallback,
  cfg: { expectedSecret: string | string[]; zoneId?: string },
): MonetagDecision {
  const secrets = (Array.isArray(cfg.expectedSecret) ? cfg.expectedSecret : [cfg.expectedSecret])
    .map((s) => s.trim()).filter(Boolean);
  if (!secrets.length) return { action: "reject", reason: "not_configured" };
  if (!secrets.some((s) => secretMatches(cb.secret, s)))
    return { action: "reject", reason: "bad_secret" };
  if (cb.zoneId && cfg.zoneId && cb.zoneId !== cfg.zoneId)
    return { action: "ignore", reason: "wrong_zone" };
  // Only a backend-confirmed valued event may credit.
  if (cb.rewardEventType !== "valued")
    return { action: "ignore", reason: "non_valued" };
  if (!UUID_RE.test(cb.userUuid) || !UUID_RE.test(cb.intentId))
    return { action: "ignore", reason: "invalid_ymid" };
  return { action: "credit", userUuid: cb.userUuid, intentId: cb.intentId };
}

/** 10 legitimate daily opportunities (voluntary; inventory permitting). */
export const DAILY_AD_OPPORTUNITIES = [
  { key: "navigation_break", label: "Home / navigation break", format: "inApp", count: 1 },
  { key: "tap_energy_refill", label: "Tap & Earn energy refill", format: "reward", count: 2 },
  { key: "tap_multiplier", label: "Tap & Earn multiplier", format: "reward", count: 1 },
  { key: "watch_earn", label: "Watch & Earn", format: "reward", count: 3 },
  { key: "game_completion", label: "Game completion break", format: "inApp", count: 1 },
  { key: "game_bonus", label: "Optional game bonus", format: "reward", count: 1 },
  { key: "sponsored_task", label: "Sponsored task", format: "popup", count: 1 },
] as const;
export const DAILY_AD_TARGET = DAILY_AD_OPPORTUNITIES.reduce((n, o) => n + o.count, 0); // 10
export const AD_MISSION_MILESTONES = [1, 3, 5, 10] as const;
export function missionProgress(todayRewarded: number) {
  return AD_MISSION_MILESTONES.map((m) => ({
    milestone: m, reached: todayRewarded >= m,
    // Mission bonus points are NOT promised/credited until incentivized-
    // traffic policy for mission bonuses is confirmed.
    bonusPoints: 0,
  }));
}
export const AD_INTENT_TTL_SECONDS = 15 * 60;
export function intentExpired(createdAtMs: number, nowMs: number): boolean {
  return nowMs - createdAtMs > AD_INTENT_TTL_SECONDS * 1000;
}

/** Non-rewarded / banner placement policy — capped, never annoying. */
export type AdPlacementId = "app_start" | "navigation" | "game_complete" | "banner";
export const AD_PLACEMENT_CAPS: Record<AdPlacementId, { dailyCap: number; sessionCap: number; minIntervalMs: number }> = {
  app_start: { dailyCap: 2, sessionCap: 1, minIntervalMs: 4 * 60 * 60 * 1000 },
  navigation: { dailyCap: 3, sessionCap: 3, minIntervalMs: 3 * 60 * 1000 },
  game_complete: { dailyCap: 5, sessionCap: 5, minIntervalMs: 2 * 60 * 1000 },
  banner: { dailyCap: 4, sessionCap: 4, minIntervalMs: 60 * 1000 },
};
export const AD_GLOBAL_DAILY_CAP = 8;
export const AD_GLOBAL_MIN_GAP_MS = 90 * 1000;
export interface AdPlacementState { day: string; counts: Partial<Record<AdPlacementId, number>>; lastAt: Partial<Record<AdPlacementId, number>>; lastAnyAt: number }
export const emptyAdPlacementState = (day: string): AdPlacementState => ({ day, counts: {}, lastAt: {}, lastAnyAt: 0 });
export function canShowAdPlacement(id: AdPlacementId, s: AdPlacementState, nowMs: number, sessionCount = 0): boolean {
  const cap = AD_PLACEMENT_CAPS[id];
  const total = Object.values(s.counts).reduce((n, c) => n + (c ?? 0), 0);
  if (total >= AD_GLOBAL_DAILY_CAP) return false;
  if ((s.counts[id] ?? 0) >= cap.dailyCap || sessionCount >= cap.sessionCap) return false;
  if (s.lastAnyAt && nowMs - s.lastAnyAt < AD_GLOBAL_MIN_GAP_MS) return false;
  if (s.lastAt[id] && nowMs - s.lastAt[id]! < cap.minIntervalMs) return false;
  return true;
}
export function recordAdPlacement(id: AdPlacementId, s: AdPlacementState, nowMs: number): AdPlacementState {
  return { ...s, counts: { ...s.counts, [id]: (s.counts[id] ?? 0) + 1 }, lastAt: { ...s.lastAt, [id]: nowMs }, lastAnyAt: nowMs };
}
/** Pages where interstitials must never interrupt. */
export function isAdFreePath(path: string): boolean {
  return ["/app/onboarding", "/app/earn/ads", "/app/wallet", "/app/settings", "/app/privacy", "/app/terms", "/app/help"].some((p) => path.startsWith(p));
}
