import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  MONETAG_ZONE_ID, MONETAG_INAPP_SETTINGS, buildYmid,
  parseMonetagCallback, decideMonetagCallback, MONETAG_FALLBACK_SECRET,
  DAILY_AD_TARGET, missionProgress, intentExpired,
  canShowAdPlacement, recordAdPlacement, emptyAdPlacementState, isAdFreePath, AD_PLACEMENT_CAPS,
} from "@/lib/ads/monetag";

const USER = "11111111-2222-3333-4444-555555555555";
const INTENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const cfg = { expectedSecret: "s3cret-value", zoneId: MONETAG_ZONE_ID };
const cb = (q: string) => parseMonetagCallback(new URLSearchParams(q));
const good = `ymid=${buildYmid(USER, INTENT)}&reward_event_type=valued&zone_id=12477738&secret=s3cret-value`;

describe("Monetag zone 12477738 callback decision", () => {
  it("credits only valued + exact secret + uuid.intent ymid", () => {
    expect(decideMonetagCallback(cb(good), cfg))
      .toEqual({ action: "credit", userUuid: USER, intentId: INTENT });
  });
  it("never credits non-valued events", () => {
    for (const type of ["non_valued", "", "click"]) {
      const q = good.replace("valued", type);
      expect(decideMonetagCallback(cb(q), cfg)).toEqual({ action: "ignore", reason: "non_valued" });
    }
  });
  it("rejects bad/missing secret and disabled config", () => {
    expect(decideMonetagCallback(cb(good.replace("s3cret-value", "wrong")), cfg).action).toBe("reject");
    expect(decideMonetagCallback(cb(good.replace("&secret=s3cret-value", "")), cfg).action).toBe("reject");
    expect(decideMonetagCallback(cb(good), { expectedSecret: "" }))
      .toEqual({ action: "reject", reason: "not_configured" });
  });
  it("accepts either env secret or fallback secret from array", () => {
    const arr = { expectedSecret: ["env-secret", MONETAG_FALLBACK_SECRET], zoneId: MONETAG_ZONE_ID };
    expect(decideMonetagCallback(cb(good.replace("s3cret-value", "env-secret")), arr).action).toBe("credit");
    expect(decideMonetagCallback(cb(good.replace("s3cret-value", MONETAG_FALLBACK_SECRET)), arr).action).toBe("credit");
    expect(decideMonetagCallback(cb(good.replace("s3cret-value", "other")), arr).action).toBe("reject");
    expect(decideMonetagCallback(cb(good), { expectedSecret: ["", " "] }))
      .toEqual({ action: "reject", reason: "not_configured" });
  });
  it("ignores invalid ymid and wrong zone", () => {
    expect(decideMonetagCallback(cb(good.replace(buildYmid(USER, INTENT), "abc")), cfg))
      .toEqual({ action: "ignore", reason: "invalid_ymid" });
    expect(decideMonetagCallback(cb(good.replace("12477738", "999")), cfg))
      .toEqual({ action: "ignore", reason: "wrong_zone" });
  });
  it("in-app settings are exactly as directed", () => {
    expect(MONETAG_INAPP_SETTINGS)
      .toEqual({ frequency: 2, capping: 0.1, interval: 30, timeout: 5, everyPage: false });
  });
});

describe("Monetag integration wiring (source guards)", () => {
  it("SDK in head with zone + data-sdk, no other ad SDK", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain('<script src="//libtl.com/sdk.js" data-zone="12477738" data-sdk="show_12477738" />');
    expect(layout).not.toMatch(/adsgram/i);
  });
  it("client: Monetag interstitial/popup/in-app exact calls only", () => {
    const src = readFileSync("src/components/AdReward.tsx", "utf8");
    expect(src).toContain("launchRewardedWithFallback");
    expect(src).toContain("buildYmid(intent.userId, intent.intentId)");
    expect(src).toContain('type: "pop"');
    expect(src).toContain('show({ type: "inApp", inAppSettings: { ...MONETAG_INAPP_SETTINGS } })');
    expect(src).not.toMatch(/adsgram/i);
  });
  it("no AdsGram anywhere in active source", () => {
    const { execSync } = require("node:child_process");
    const hits = execSync("grep -rni adsgram src .env.example || true", { encoding: "utf8" });
    expect(hits).toBe("");
  });
  it("postback consumes pending intent atomically, valued only", () => {
    const src = readFileSync("src/app/api/ads/postback/[provider]/route.ts", "utf8");
    expect(src).toContain("handleMonetagCallback");
    expect(src).toContain('eq("id", decision.intentId).eq("user_id", decision.userUuid).eq("status", "pending")');
    expect(src).toContain("monetag:${decision.intentId}");
  });
});

describe("daily opportunities + mission + intent expiry", () => {
  it("targets 10 legitimate opportunities", () => { expect(DAILY_AD_TARGET).toBe(10); });
  it("mission milestones 1/3/5/10, no bonus promised", () => {
    expect(missionProgress(3).map((m) => m.reached)).toEqual([true, true, false, false]);
    expect(missionProgress(10).every((m) => m.bonusPoints === 0)).toBe(true);
  });
  it("intent expires after 15 minutes", () => {
    expect(intentExpired(0, 14 * 60_000)).toBe(false);
    expect(intentExpired(0, 16 * 60_000)).toBe(true);
  });
});

describe("placement caps (start/mid/end/banner)", () => {
  it("caps per placement, session, global gap and daily total", () => {
    let s = emptyAdPlacementState("2026-12-15");
    expect(canShowAdPlacement("app_start", s, 1_000_000, 0)).toBe(true);
    s = recordAdPlacement("app_start", s, 1_000_000);
    expect(canShowAdPlacement("app_start", s, 1_600_000, 1)).toBe(false); // session cap
    expect(canShowAdPlacement("navigation", s, 1_060_000, 0)).toBe(false); // global 90s gap
    expect(canShowAdPlacement("navigation", s, 1_091_000, 0)).toBe(true);
    for (let i = 0; i < 3; i++) s = recordAdPlacement("navigation", s, 1_200_000 + i * 200_000);
    expect(canShowAdPlacement("navigation", s, 3_000_000, 0)).toBe(false); // daily cap 3
    expect(AD_PLACEMENT_CAPS.game_complete.dailyCap).toBe(5);
    expect(AD_PLACEMENT_CAPS.banner.dailyCap).toBe(4);
  });
  it("never interrupts ad-free pages", () => {
    for (const p of ["/app/onboarding", "/app/earn/ads", "/app/wallet", "/app/settings"])
      expect(isAdFreePath(p)).toBe(true);
    for (const p of ["/app", "/app/earn", "/app/play", "/app/profile"])
      expect(isAdFreePath(p)).toBe(false);
  });
  it("wiring: shell placements, banners on 4 pages, game-complete hook", () => {
    expect(readFileSync("src/components/MiniAppShell.tsx", "utf8")).toContain("MonetagPlacements pathname={path}");
    expect(readFileSync("src/app/app/page.tsx", "utf8")).toContain('<AdBanner slot="home" />');
    expect(readFileSync("src/app/app/earn/page.tsx", "utf8")).toContain('<AdBanner slot="earn" />');
    expect(readFileSync("src/app/app/play/page.tsx", "utf8")).toContain('<AdBanner slot="play" />');
    expect(readFileSync("src/app/app/play/page.tsx", "utf8")).toContain("showGameCompleteAd");
    expect(readFileSync("src/components/ProfileReferrals.tsx", "utf8")).toContain('<AdBanner slot="profile" />');
    const ad = readFileSync("src/components/AdReward.tsx", "utf8");
    expect(ad).toContain('showInAppPlacement("app_start")');
    expect(ad).toContain('showInAppPlacement("navigation")');
    expect(ad).toContain('showInAppPlacement("game_complete")');
    expect(ad).toContain("launchRewardedWithFallback"); // Ad Center rewarded kept
  });
});
