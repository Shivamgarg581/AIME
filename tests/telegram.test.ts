import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildMiniAppLink,
  parseReferralStartParam,
  referralStartParam,
  validateInitData,
} from "../src/lib/telegram";

const BOT_TOKEN = "123456789:AAEtest-token-for-unit-tests-only";
const NOW = 1_800_000_000;

/** Build initData exactly the way Telegram does, for a known bot token. */
function buildInitData(fields: Record<string, string>, token = BOT_TOKEN): string {
  const dataCheckString = Object.entries(fields)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  const params = new URLSearchParams(fields);
  params.set("hash", hash);
  return params.toString();
}

function validFields(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    auth_date: String(NOW - 60),
    query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
    user: JSON.stringify({
      id: 424242,
      first_name: "Test",
      last_name: "User",
      username: "testuser",
      language_code: "en",
    }),
    ...overrides,
  };
}

describe("validateInitData", () => {
  it("accepts correctly signed initData and parses the user", () => {
    const result = validateInitData(buildInitData(validFields()), BOT_TOKEN, {
      nowSeconds: NOW,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.id).toBe(424242);
      expect(result.user.username).toBe("testuser");
      expect(result.user.first_name).toBe("Test");
      expect(result.authDate).toBe(NOW - 60);
      expect(result.startParam).toBeUndefined();
    }
  });

  it("accepts modern Telegram initData containing a signed signature field", () => {
    const params = new URLSearchParams(buildInitData(validFields({ signature: "example-ed25519-signature" })));
    expect(validateInitData(params.toString(), BOT_TOKEN, { nowSeconds: NOW }).ok).toBe(true);
    params.set("signature", "tampered");
    expect(validateInitData(params.toString(), BOT_TOKEN, { nowSeconds: NOW }).ok).toBe(false);
  });

  it("parses start_param (referral code)", () => {
    const initData = buildInitData(validFields({ start_param: "ref_ABC123" }));
    const result = validateInitData(initData, BOT_TOKEN, { nowSeconds: NOW });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.startParam).toBe("ref_ABC123");
      expect(parseReferralStartParam(result.startParam)).toBe("ABC123");
    }
  });

  it("rejects a tampered user payload", () => {
    const initData = buildInitData(validFields());
    const tampered = initData.replace("424242", "999999");
    const result = validateInitData(tampered, BOT_TOKEN, { nowSeconds: NOW });
    expect(result.ok).toBe(false);
  });

  it("rejects a tampered hash", () => {
    const params = new URLSearchParams(buildInitData(validFields()));
    const hash = params.get("hash") ?? "";
    params.set("hash", (hash.startsWith("a") ? "b" : "a") + hash.slice(1));
    const result = validateInitData(params.toString(), BOT_TOKEN, {
      nowSeconds: NOW,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/hash/);
  });

  it("rejects initData signed with a different bot token", () => {
    const initData = buildInitData(validFields(), "999999:WRONG-token");
    const result = validateInitData(initData, BOT_TOKEN, { nowSeconds: NOW });
    expect(result.ok).toBe(false);
  });

  it("rejects expired initData", () => {
    const initData = buildInitData(
      validFields({ auth_date: String(NOW - 25 * 60 * 60) }),
    );
    const result = validateInitData(initData, BOT_TOKEN, { nowSeconds: NOW });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/expired/);
  });

  it("honours a custom maxAgeSeconds", () => {
    const initData = buildInitData(validFields({ auth_date: String(NOW - 600) }));
    expect(
      validateInitData(initData, BOT_TOKEN, { nowSeconds: NOW, maxAgeSeconds: 300 }).ok,
    ).toBe(false);
    expect(
      validateInitData(initData, BOT_TOKEN, { nowSeconds: NOW, maxAgeSeconds: 3600 }).ok,
    ).toBe(true);
  });

  it("rejects missing hash, empty input and missing user", () => {
    expect(validateInitData("", BOT_TOKEN).ok).toBe(false);
    expect(validateInitData("auth_date=1", BOT_TOKEN).ok).toBe(false);
    const noUser = buildInitData({ auth_date: String(NOW) });
    expect(validateInitData(noUser, BOT_TOKEN, { nowSeconds: NOW }).ok).toBe(false);
  });
});

describe("referral start params and mini app links", () => {
  it("round-trips referral codes", () => {
    expect(referralStartParam("ABC123")).toBe("ref_ABC123");
    expect(parseReferralStartParam("ref_ABC123")).toBe("ABC123");
    expect(parseReferralStartParam("something-else")).toBeNull();
    expect(parseReferralStartParam("ref_")).toBeNull();
    expect(parseReferralStartParam(undefined)).toBeNull();
    expect(parseReferralStartParam(null)).toBeNull();
  });

  it("builds mini app links", () => {
    expect(buildMiniAppLink("aime_bot", "app")).toBe("https://t.me/aime_bot/app");
    expect(buildMiniAppLink("@aime_bot", "app", referralStartParam("XYZ9"))).toBe(
      "https://t.me/aime_bot/app?startapp=ref_XYZ9",
    );
    expect(() => buildMiniAppLink("bad bot!", "app")).toThrow();
  });
});
