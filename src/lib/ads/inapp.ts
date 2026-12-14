/**
 * Monetag In-App Interstitial scheduling policy (non-rewarded, revenue only).
 *
 * Official SDK semantics (docs.monetag.com/docs/ad-integration/inapp-interstitial):
 * one `show_<zone>({ type: "inApp", inAppSettings })` call sets an automatic
 * schedule — repeated calls are ignored and do not replace running settings.
 * - `timeout`:   seconds before the first ad is eligible to show
 * - `interval`:  seconds between ads
 * - `frequency`: maximum ads inside the `capping` window
 * - `capping`:   window length in hours
 * - `everyPage`: false keeps one session across in-app navigation
 *
 * AIME policy: first ad shortly after app start (session start itself is
 * deferred until Telegram sign-in settles, so it never blocks login), then
 * one ad every 15 minutes, at most 8 ads per 2-hour window. No ymid is sent,
 * so these impressions can never credit points (see parseMonetagPostback).
 */
export const INAPP_SETTINGS = {
  frequency: 8,
  capping: 2,
  interval: 15 * 60,
  timeout: 15,
  everyPage: false,
} as const;

/** Minimum gap between in-app sessions across app reloads (ms). Prevents a
 *  fresh "first ad" on every reload: a new session may only start once the
 *  previous one is at least one interval old. */
export const INAPP_MIN_SESSION_GAP_MS = INAPP_SETTINGS.interval * 1000;

/** sessionStorage key holding the last in-app session start (epoch ms). */
export const INAPP_LAST_START_KEY = "aime:monetag-inapp-last-start";

/**
 * Routes where starting the auto-session would interrupt active play (or
 * stack on top of a user-chosen rewarded ad). The SDK schedule cannot be
 * paused once running, so the session start is deferred until the user is
 * on a safe route; later interval ads are governed by the 15-minute
 * interval + frequency cap above.
 */
export function isInAppSafePath(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname === "/app/play" || pathname.startsWith("/app/play/")) return false;
  if (pathname === "/app/earn/ads" || pathname.startsWith("/app/earn/ads/")) return false;
  if (pathname === "/app/onboarding" || pathname.startsWith("/app/onboarding/")) return false;
  return true;
}

/**
 * How long to wait before starting a new in-app session, given the previous
 * session start (epoch ms, null/invalid = none). 0 when the previous session
 * is at least one interval old (or never happened).
 */
export function inAppStartDelayMs(lastStartAt: number | null, now: number): number {
  if (lastStartAt === null || !Number.isFinite(lastStartAt) || lastStartAt <= 0) return 0;
  const elapsed = now - lastStartAt;
  if (elapsed >= INAPP_MIN_SESSION_GAP_MS) return 0;
  // Clock skew / future timestamp: treat as just started, wait a full gap.
  return INAPP_MIN_SESSION_GAP_MS - Math.max(0, elapsed);
}
