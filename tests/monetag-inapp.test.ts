import { describe, expect, it } from "vitest";
import {
  INAPP_MIN_SESSION_GAP_MS,
  INAPP_SETTINGS,
  inAppStartDelayMs,
  isInAppSafePath,
} from "../src/lib/ads/inapp";

describe("Monetag in-app interstitial settings", () => {
  it("shows first ad shortly after start, then every 15 minutes, capped", () => {
    expect(INAPP_SETTINGS.timeout).toBe(15); // first ad ~15s after session start
    expect(INAPP_SETTINGS.interval).toBe(15 * 60); // then every 15 minutes
    expect(INAPP_SETTINGS.frequency).toBe(8); // frequency cap…
    expect(INAPP_SETTINGS.capping).toBe(2); // …per 2-hour window
    expect(INAPP_SETTINGS.everyPage).toBe(false); // one session across navigation
    // Cap is consistent with the interval: 8 ads at 15-min spacing fit in 2h.
    expect(INAPP_SETTINGS.frequency * INAPP_SETTINGS.interval).toBeLessThanOrEqual(
      INAPP_SETTINGS.capping * 3600,
    );
  });
});

describe("isInAppSafePath (no interruption during active play)", () => {
  it("blocks game, tap and rewarded-ad routes", () => {
    expect(isInAppSafePath("/app/play")).toBe(false);
    expect(isInAppSafePath("/app/play/tap")).toBe(false);
    expect(isInAppSafePath("/app/earn/ads")).toBe(false);
    expect(isInAppSafePath("/app/onboarding")).toBe(false);
  });

  it("allows ordinary Mini App routes", () => {
    expect(isInAppSafePath("/app")).toBe(true);
    expect(isInAppSafePath("/app/earn")).toBe(true);
    expect(isInAppSafePath("/app/profile")).toBe(true);
    expect(isInAppSafePath("/app/airdrop")).toBe(true);
  });

  it("does not block look-alike prefixes", () => {
    expect(isInAppSafePath("/app/playground")).toBe(true);
    expect(isInAppSafePath("")).toBe(false);
  });
});

describe("inAppStartDelayMs (reload cannot farm a fresh first ad)", () => {
  const now = 1_700_000_000_000;

  it("starts immediately when there was no previous session", () => {
    expect(inAppStartDelayMs(null, now)).toBe(0);
    expect(inAppStartDelayMs(Number.NaN, now)).toBe(0);
    expect(inAppStartDelayMs(0, now)).toBe(0);
  });

  it("starts immediately once the previous session is an interval old", () => {
    expect(inAppStartDelayMs(now - INAPP_MIN_SESSION_GAP_MS, now)).toBe(0);
    expect(inAppStartDelayMs(now - INAPP_MIN_SESSION_GAP_MS - 60_000, now)).toBe(0);
  });

  it("waits out the remainder of the interval after a recent session", () => {
    expect(inAppStartDelayMs(now - 60_000, now)).toBe(INAPP_MIN_SESSION_GAP_MS - 60_000);
    expect(inAppStartDelayMs(now, now)).toBe(INAPP_MIN_SESSION_GAP_MS);
  });

  it("treats a future timestamp (clock skew) as just started", () => {
    expect(inAppStartDelayMs(now + 60_000, now)).toBe(INAPP_MIN_SESSION_GAP_MS);
  });
});
