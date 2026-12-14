/**
 * AdsGram (primary ad provider, platform 61298) — official integration
 * per https://docs.adsgram.ai/publisher/llms and
 * https://docs.adsgram.ai/publisher/get-block-id
 *
 * Formats: Reward (numeric blockId), Interstitial (`int-xxx`),
 * Task (`task-xxx`, <adsgram-task> web component).
 *
 * Reward URL: AdsGram sends a GET with [userId] replaced by the user's
 * Telegram ID after a rewarded view (docs: get-block-id#moderation).
 * It carries NO event id and NO signature, so a bare callback cannot
 * distinguish a genuine completion from a replay. AIME therefore only
 * credits when ALL of these hold:
 *   1. the URL carries our secret (only ever set in the AdsGram
 *      dashboard + server env, never shipped to clients), and
 *   2. the user has a pending ad intent created by our authenticated
 *      client immediately before showing the ad, and
 *   3. that intent is atomically consumed (one callback = one intent;
 *      a replay finds no pending intent and credits nothing), and
 *   4. record_ad_event enforces cooldown / daily cap / idempotency.
 * If the secret is not configured, the callback stays disabled.
 */
export const ADSGRAM_PLATFORM_ID = "61298";
export const ADSGRAM_SDK_URL = "https://sad.adsgram.ai/js/sad.min.js";

export type AdsgramFormat = "reward" | "interstitial" | "task";

export function validBlockId(format: AdsgramFormat, blockId: string): boolean {
  const id = (blockId ?? "").trim();
  if (format === "reward") return /^\d+$/.test(id);
  if (format === "interstitial") return /^int-\d+$/.test(id);
  return /^task-\d+$/.test(id);
}

export interface AdsgramCallback { userid: string; secret: string }
export function parseAdsgramCallback(params: URLSearchParams): AdsgramCallback {
  return {
    userid: (params.get("userid") ?? params.get("userId") ?? "").trim(),
    secret: (params.get("secret") ?? "").trim(),
  };
}

export type AdsgramDecision =
  | { action: "credit"; telegramId: string }
  | { action: "reject"; reason: "not_configured" | "bad_secret" }
  | { action: "ignore"; reason: "invalid_userid" };

export function decideAdsgramCallback(
  cb: AdsgramCallback,
  cfg: { expectedSecret: string },
): AdsgramDecision {
  if (!cfg.expectedSecret) return { action: "reject", reason: "not_configured" };
  const expected = cfg.expectedSecret.trim();
  let diff = cb.secret.length ^ expected.length;
  for (let i = 0; i < Math.max(cb.secret.length, expected.length); i++)
    diff |= (cb.secret.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  if (!cb.secret || diff !== 0)
    return { action: "reject", reason: "bad_secret" };
  if (!/^\d{5,20}$/.test(cb.userid)) return { action: "ignore", reason: "invalid_userid" };
  return { action: "credit", telegramId: cb.userid };
}

/** 10 legitimate daily opportunities (voluntary; inventory permitting). */
export const DAILY_AD_OPPORTUNITIES = [
  { key: "navigation_break", label: "Home / navigation break", format: "interstitial", count: 1 },
  { key: "tap_energy_refill", label: "Tap & Earn energy refill", format: "reward", count: 2 },
  { key: "tap_multiplier", label: "Tap & Earn multiplier", format: "reward", count: 1 },
  { key: "watch_earn", label: "Watch & Earn", format: "reward", count: 3 },
  { key: "game_completion", label: "Game completion break", format: "interstitial", count: 1 },
  { key: "game_bonus", label: "Optional game bonus", format: "reward", count: 1 },
  { key: "sponsored_task", label: "Sponsored task", format: "task", count: 1 },
] as const;
export const DAILY_AD_TARGET = DAILY_AD_OPPORTUNITIES.reduce((n, o) => n + o.count, 0); // 10
export const AD_MISSION_MILESTONES = [1, 3, 5, 10] as const;

export function missionProgress(todayRewarded: number) {
  return AD_MISSION_MILESTONES.map((m) => ({
    milestone: m,
    reached: todayRewarded >= m,
    // Mission bonus points are NOT promised/credited until AdsGram
    // incentivized-traffic policy for mission bonuses is confirmed.
    bonusPoints: 0,
  }));
}

/** Interstitial frequency guard: natural breaks only, never forced. */
export const INTERSTITIAL_MIN_INTERVAL_MS = 5 * 60 * 1000;
export const INTERSTITIAL_DAILY_CAP = 3;
export function interstitialAllowed(
  state: { lastShownAt: number | null; shownToday: number },
  now: number,
): boolean {
  if (state.shownToday >= INTERSTITIAL_DAILY_CAP) return false;
  if (state.lastShownAt && now - state.lastShownAt < INTERSTITIAL_MIN_INTERVAL_MS) return false;
  return true;
}

export const AD_INTENT_TTL_SECONDS = 15 * 60;
export function intentExpired(createdAtMs: number, nowMs: number): boolean {
  return nowMs - createdAtMs > AD_INTENT_TTL_SECONDS * 1000;
}
