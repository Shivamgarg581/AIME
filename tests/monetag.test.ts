import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  MONETAG_ZONE_ID, MONETAG_INAPP_SETTINGS, buildYmid,
  parseMonetagCallback, decideMonetagCallback,
} from "@/lib/ads/monetag";

const USER = "11111111-2222-3333-4444-555555555555";
const INTENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const cfg = { expectedSecret: "s3cret-value", zoneId: MONETAG_ZONE_ID };
const cb = (q: string) => parseMonetagCallback(new URLSearchParams(q));
const good = `ymid=${buildYmid(USER, INTENT)}&reward_event_type=valued&zone_id=12495556&secret=s3cret-value`;

describe("Monetag zone 12495556 callback decision", () => {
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
  it("ignores invalid ymid and wrong zone", () => {
    expect(decideMonetagCallback(cb(good.replace(buildYmid(USER, INTENT), "abc")), cfg))
      .toEqual({ action: "ignore", reason: "invalid_ymid" });
    expect(decideMonetagCallback(cb(good.replace("12495556", "999")), cfg))
      .toEqual({ action: "ignore", reason: "wrong_zone" });
  });
  it("in-app settings are exactly as directed", () => {
    expect(MONETAG_INAPP_SETTINGS)
      .toEqual({ frequency: 2, capping: 0.1, interval: 30, timeout: 5, everyPage: false });
  });
});

describe("Monetag integration wiring (source guards)", () => {
  it("SDK in head with zone + data-sdk, AdsGram kept", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain('<script src="//libtl.com/sdk.js" data-zone="12495556" data-sdk="show_12495556" />');
    expect(layout).toContain("sad.adsgram.ai");
  });
  it("client: AdsGram first, Monetag interstitial/popup/in-app exact calls", () => {
    const src = readFileSync("src/components/AdReward.tsx", "utf8");
    expect(src).toContain("launchRewardedWithFallback");
    expect(src).toContain("buildYmid(intent.userId, intent.intentId)");
    expect(src).toContain('show("pop")');
    expect(src).toContain('show({ type: "inApp", inAppSettings: { ...MONETAG_INAPP_SETTINGS } })');
  });
  it("postback consumes pending intent atomically, valued only", () => {
    const src = readFileSync("src/app/api/ads/postback/[provider]/route.ts", "utf8");
    expect(src).toContain("handleMonetagCallback");
    expect(src).toContain('eq("id", decision.intentId).eq("user_id", decision.userUuid).eq("status", "pending")');
    expect(src).toContain("monetag:${decision.intentId}");
  });
});
