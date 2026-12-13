import { describe, expect, it } from "vitest";
import {
  CONTENT_TOPICS, MARKETING_PLATFORMS, blockedByEmergencyStop, canTransition,
  containsBannedPhrase, draftCreateSchema, generateDraft, socialAccountSchema,
} from "../src/lib/marketing";

describe("marketing content generator", () => {
  it("generates original drafts for telegram/x/instagram with hashtags", () => {
    for (const platform of ["telegram_channel", "x", "instagram"] as const) {
      const draft = generateDraft(platform, "welcome");
      expect(draft.title.length).toBeGreaterThan(0);
      expect(draft.body).toContain("AIME");
      expect(draft.hashtags.length).toBeGreaterThan(0);
      expect(draft.body).toContain("#AIME");
    }
  });

  it("keeps X posts within 280 characters for every topic", () => {
    for (const topic of CONTENT_TOPICS) {
      expect(generateDraft("x", topic).body.length).toBeLessThanOrEqual(280);
    }
  });

  it("never promises guaranteed earnings in any template", () => {
    for (const topic of CONTENT_TOPICS) {
      for (const platform of MARKETING_PLATFORMS) {
        const draft = generateDraft(platform, topic);
        expect(containsBannedPhrase(`${draft.title}\n${draft.body}`)).toBeNull();
      }
    }
    expect(containsBannedPhrase("Guaranteed profit for everyone!")).not.toBeNull();
    expect(containsBannedPhrase("Rewards come from real settled revenue, shared by points.")).toBeNull();
  });

  it("distinguishes points from tokens and warns about scams", () => {
    expect(generateDraft("telegram_channel", "faq").body).toContain("points are off-chain");
    expect(generateDraft("telegram_channel", "scam_warning").body).toContain("@OfficialAimeBot");
    expect(generateDraft("telegram_channel", "token_launch").body).toContain(
      "HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9",
    );
  });
});

describe("marketing approval workflow", () => {
  it("allows draft -> approved -> scheduled -> published only in order", () => {
    expect(canTransition("draft", "approved")).toBe(true);
    expect(canTransition("approved", "scheduled")).toBe(true);
    expect(canTransition("scheduled", "published")).toBe(true);
    expect(canTransition("draft", "published")).toBe(false);
    expect(canTransition("draft", "scheduled")).toBe(false);
    expect(canTransition("published", "draft")).toBe(false);
  });

  it("emergency stop blocks scheduling and publishing only", () => {
    expect(blockedByEmergencyStop("scheduled")).toBe(true);
    expect(blockedByEmergencyStop("published")).toBe(true);
    expect(blockedByEmergencyStop("approved")).toBe(false);
    expect(blockedByEmergencyStop("archived")).toBe(false);
  });
});

describe("marketing input schemas", () => {
  it("validates account registry input", () => {
    const ok = socialAccountSchema.parse({
      platform: "telegram_channel", username: "aimeannouncements",
      url: "https://t.me/aimeannouncements",
    });
    expect(ok.status).toBe("planned");
    expect(() => socialAccountSchema.parse({ platform: "myspace", username: "x" })).toThrow();
    expect(() => socialAccountSchema.parse({ platform: "x", username: "" })).toThrow();
  });

  it("validates draft generation input", () => {
    const ok = draftCreateSchema.parse({ platform: "instagram", topic: "gaming", generate: true });
    expect(ok.generate).toBe(true);
    expect(() => draftCreateSchema.parse({ platform: "instagram", body: "" })).toThrow();
  });
});
