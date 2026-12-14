import { describe, expect, it } from "vitest";
import {
  buildMonetagYmid,
  parseMonetagYmid,
  parseMonetagPostback,
  verifyMonetagSecret,
} from "../src/lib/ads/monetag";

const USER = "11111111-2222-4333-8444-555555555555";
const EVENT = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("monetag ymid", () => {
  it("round-trips user and event ids with Monetag-safe characters only", () => {
    const ymid = buildMonetagYmid(USER, EVENT);
    expect(ymid).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(parseMonetagYmid(ymid)).toEqual({ userId: USER, eventId: EVENT });
  });
  it("rejects malformed ymids", () => {
    expect(parseMonetagYmid("")).toBeNull();
    expect(parseMonetagYmid(USER)).toBeNull();
    expect(parseMonetagYmid("user123_ad_5")).toBeNull();
    expect(parseMonetagYmid(`${USER}.${EVENT}.extra`)).toBeNull();
    expect(parseMonetagYmid(`${USER}.not-a-uuid`)).toBeNull();
  });
});

describe("monetag secret", () => {
  it("accepts only the exact secret", () => {
    expect(verifyMonetagSecret("s3cret-token", "s3cret-token")).toBe(true);
    expect(verifyMonetagSecret("wrong-token!", "s3cret-token")).toBe(false);
    expect(verifyMonetagSecret("", "s3cret-token")).toBe(false);
    expect(verifyMonetagSecret(null, "s3cret-token")).toBe(false);
    expect(verifyMonetagSecret("s3cret-token", "")).toBe(false);
  });
});

function params(over: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({
    secret: "s3cret-token",
    ymid: buildMonetagYmid(USER, EVENT),
    event_type: "impression",
    reward_event_type: "valued",
    zone_id: "12477738",
    sub_zone_id: "12477738",
    request_var: "rewarded_ad_center",
    telegram_id: "8826493785",
    estimated_price: "0.0037000",
    ...over,
  });
}

describe("monetag postback parsing", () => {
  it("parses a valued impression as creditable", () => {
    const pb = parseMonetagPostback(params());
    expect(pb.creditable).toBe(true);
    expect(pb.userId).toBe(USER);
    expect(pb.eventId).toBe(EVENT);
    expect(pb.zoneId).toBe("12477738");
    expect(pb.telegramId).toBe("8826493785");
    expect(pb.estimatedPriceUsd).toBeCloseTo(0.0037);
  });
  it("never credits non_valued events", () => {
    const pb = parseMonetagPostback(params({ reward_event_type: "non_valued", estimated_price: "0.0000000" }));
    expect(pb.creditable).toBe(false);
    expect(pb.estimatedPriceUsd).toBe(0);
  });
  it("valued click is creditable (same ymid, RPC dedupes)", () => {
    expect(parseMonetagPostback(params({ event_type: "click" })).creditable).toBe(true);
  });
  it("rejects unknown event types and malformed ymid", () => {
    expect(parseMonetagPostback(params({ event_type: "view" })).creditable).toBe(false);
    const pb = parseMonetagPostback(params({ ymid: "garbage" }));
    expect(pb.creditable).toBe(false);
    expect(pb.userId).toBeNull();
  });
  it("tolerates missing telegram_id and bad price", () => {
    const pb = parseMonetagPostback(params({ telegram_id: "", estimated_price: "abc" }));
    expect(pb.telegramId).toBe("");
    expect(pb.estimatedPriceUsd).toBe(0);
    expect(pb.creditable).toBe(true);
  });
});

describe("monetag formats", () => {
  it("credits valued rewarded-popup postbacks (request_var rewarded_popup)", () => {
    const pb = parseMonetagPostback(params({ request_var: "12477738_rewarded_popup" }));
    expect(pb.creditable).toBe(true);
  });
  it("never credits in-app interstitial postbacks (non-rewarded)", () => {
    expect(parseMonetagPostback(params({ request_var: "inApp" })).creditable).toBe(false);
    expect(parseMonetagPostback(params({ ymid: "", request_var: "" })).creditable).toBe(false);
  });
});

describe("monetag postback tolerance", () => {
  it("valued with missing event_type macro still credits; unknown type blocks", () => {
    expect(parseMonetagPostback(params({ event_type: "" })).creditable).toBe(true);
    expect(parseMonetagPostback(params({ event_type: "view" })).creditable).toBe(false);
  });
  it("secret compare trims whitespace", () => {
    expect(verifyMonetagSecret(" s3cret-token ", "s3cret-token")).toBe(true);
  });
});
