import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  validBlockId, parseAdsgramCallback, decideAdsgramCallback,
  DAILY_AD_TARGET, missionProgress, interstitialAllowed, intentExpired,
} from "@/lib/ads/adsgram";

describe("AdsGram block ids (platform 61298)", () => {
  it("validates official formats", () => {
    expect(validBlockId("reward", "65492")).toBe(true);
    expect(validBlockId("interstitial", "int-65493")).toBe(true);
    expect(validBlockId("task", "task-65494")).toBe(true);
    expect(validBlockId("reward", "int-65493")).toBe(false);
    expect(validBlockId("task", "65494")).toBe(false);
    expect(validBlockId("reward", "")).toBe(false);
  });
});

describe("AdsGram Reward URL callback decision", () => {
  const cfg = { expectedSecret: "s3cret-value" };
  it("credits only with exact secret + numeric telegram id", () => {
    const cb = parseAdsgramCallback(new URLSearchParams("userid=8826493785&secret=s3cret-value"));
    expect(decideAdsgramCallback(cb, cfg)).toEqual({ action: "credit", telegramId: "8826493785" });
  });
  it("rejects bad/missing secret (replay without secret)", () => {
    for (const q of ["userid=8826493785&secret=wrong", "userid=8826493785", "userid=8826493785&secret="]) {
      expect(decideAdsgramCallback(parseAdsgramCallback(new URLSearchParams(q)), cfg).action).toBe("reject");
    }
  });
  it("disabled when secret not configured", () => {
    const cb = parseAdsgramCallback(new URLSearchParams("userid=8826493785&secret=x"));
    expect(decideAdsgramCallback(cb, { expectedSecret: "" })).toEqual({ action: "reject", reason: "not_configured" });
  });
  it("ignores invalid userid even with secret", () => {
    const cb = parseAdsgramCallback(new URLSearchParams("userid=abc&secret=s3cret-value"));
    expect(decideAdsgramCallback(cb, cfg)).toEqual({ action: "ignore", reason: "invalid_userid" });
  });
});

describe("daily opportunities + mission", () => {
  it("targets 10 legitimate opportunities", () => { expect(DAILY_AD_TARGET).toBe(10); });
  it("mission milestones 1/3/5/10, no bonus promised", () => {
    expect(missionProgress(3).map((m) => m.reached)).toEqual([true, true, false, false]);
    expect(missionProgress(10).every((m) => m.bonusPoints === 0)).toBe(true);
  });
});

describe("interstitial frequency + intent expiry", () => {
  it("caps at 3/day and 5-min interval", () => {
    expect(interstitialAllowed({ lastShownAt: null, shownToday: 0 }, 1000)).toBe(true);
    expect(interstitialAllowed({ lastShownAt: null, shownToday: 3 }, 1000)).toBe(false);
    expect(interstitialAllowed({ lastShownAt: 1000, shownToday: 1 }, 1000 + 60_000)).toBe(false);
    expect(interstitialAllowed({ lastShownAt: 1000, shownToday: 1 }, 1000 + 6 * 60_000)).toBe(true);
  });
  it("intent expires after 15 minutes (delayed callback cannot credit)", () => {
    expect(intentExpired(0, 14 * 60_000)).toBe(false);
    expect(intentExpired(0, 16 * 60_000)).toBe(true);
  });
});

describe("AdsGram + Monetag dual provider", () => {
  it("both providers present in active code", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(f) && /monetag/i.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk("src");
    expect(hits).toContain("src/lib/ads/monetag.ts");
    expect(hits).toContain("src/components/AdReward.tsx");
  });
  it("callback route consumes pending intent atomically", () => {
    const src = readFileSync("src/app/api/ads/postback/[provider]/route.ts", "utf8");
    expect(src).toContain('eq("status", "pending")');
    expect(src).toContain("no_pending_intent");
    expect(src).toContain("duplicate_callback");
  });
});
