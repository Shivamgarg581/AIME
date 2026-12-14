import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildMonetagYmid, parseMonetagPostback, decideMonetagPostback } from "../src/lib/ads/monetag";

/**
 * Reward-pipeline integration tests: exercise the SAME parse + decision
 * functions the production postback route uses, with a ledger that mirrors
 * record_ad_event semantics (unique provider_event_id = ymid, placement
 * points). Not a mocked SDK — the SDK promise never credits anything.
 */
const USER = "11111111-2222-4333-8444-555555555555";
const EVENT = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const SECRET = "pipeline-test-secret";
const ZONE = "12477738";

class FakeLedger {
  credited = new Map<string, number>();
  balance = 275;
  apply(params: URLSearchParams): { status: number; points: number; reason: string } {
    const pb = parseMonetagPostback(params);
    const d = decideMonetagPostback(pb, { expectedSecret: SECRET, expectedZoneId: ZONE });
    if (d.action === "reject") return { status: 401, points: 0, reason: d.reason };
    if (d.action === "ignore") return { status: 200, points: 0, reason: d.reason };
    if (this.credited.has(pb.ymid)) return { status: 200, points: 0, reason: "duplicate" };
    this.credited.set(pb.ymid, d.points);
    this.balance += d.points;
    return { status: 200, points: d.points, reason: d.reason };
  }
}

function postback(over: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({
    secret: SECRET,
    ymid: buildMonetagYmid(USER, EVENT),
    event_type: "impression",
    reward_event_type: "valued",
    zone_id: ZONE,
    sub_zone_id: ZONE,
    request_var: "rewarded_ad_center",
    telegram_id: "8826493785",
    estimated_price: "0.0037000",
    ...over,
  });
}

describe("reward pipeline (route decision + ledger semantics)", () => {
  it("genuine valued postback credits exactly 15 PTS once", () => {
    const l = new FakeLedger();
    expect(l.apply(postback())).toEqual({ status: 200, points: 15, reason: "valued" });
    expect(l.balance).toBe(290);
  });
  it("duplicate callback (retry/click, same ymid) credits nothing more", () => {
    const l = new FakeLedger();
    l.apply(postback());
    expect(l.apply(postback({ event_type: "click" })).points).toBe(0);
    expect(l.apply(postback()).points).toBe(0);
    expect(l.balance).toBe(290);
  });
  it("bad secret is rejected 401 and credits nothing", () => {
    const l = new FakeLedger();
    expect(l.apply(postback({ secret: "wrong" }))).toEqual({ status: 401, points: 0, reason: "bad_secret" });
    expect(l.balance).toBe(275);
  });
  it("non_valued, zone mismatch, malformed ymid and in-app never credit", () => {
    const l = new FakeLedger();
    expect(l.apply(postback({ reward_event_type: "non_valued" })).points).toBe(0);
    expect(l.apply(postback({ zone_id: "999" })).reason).toBe("zone_mismatch");
    expect(l.apply(postback({ ymid: "garbage" })).points).toBe(0);
    expect(l.apply(postback({ request_var: "inApp" })).points).toBe(0);
    expect(l.balance).toBe(275);
  });
  it("non-valued first does not burn the ymid; later valued still credits", () => {
    const l = new FakeLedger();
    l.apply(postback({ reward_event_type: "non_valued" }));
    expect(l.apply(postback()).points).toBe(15);
  });
});

describe("official SDK integration guards", () => {
  const adReward = readFileSync("src/components/AdReward.tsx", "utf8");
  it("rewarded interstitial uses exact official call, no type:end", () => {
    expect(adReward).toContain("showAd({ ymid, requestVar })");
    expect(adReward).not.toContain('type: "end"');
  });
  it("automatic inApp ads are off unless explicitly enabled", () => {
    expect(adReward).toContain('NEXT_PUBLIC_MONETAG_INAPP_ENABLED !== "true"');
  });
  it("pending tracker rescans and listens for same-tab pending events", () => {
    expect(adReward).toContain('"aime:pending-ad"');
    expect(adReward).toContain("setInterval(scan, 2000)");
  });
  it("diagnostic page calls SDK directly without wrappers/preload", () => {
    const diag = readFileSync("src/app/app/earn/ads/diagnostic/page.tsx", "utf8");
    expect(diag).toContain('showAd({ ymid: id, requestVar: "diagnostic" })');
    expect(diag).not.toContain("launchMonetagRewarded");
    expect(diag).not.toContain("type: \"preload\"");
  });
});
