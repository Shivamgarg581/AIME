import { describe, it, expect } from "vitest";
import { isMemberStatus, normalizeChatId, verifyChatMembership } from "@/lib/telegram-membership";
import { csvCell, toCsv } from "@/lib/csv";
import { pointsForScore, validateGameScore } from "@/lib/games";

describe("telegram membership", () => {
  it("accepts member/admin/creator and restricted members only", () => {
    expect(isMemberStatus("member")).toBe(true);
    expect(isMemberStatus("administrator")).toBe(true);
    expect(isMemberStatus("creator")).toBe(true);
    expect(isMemberStatus("restricted", true)).toBe(true);
    expect(isMemberStatus("restricted", false)).toBe(false);
    expect(isMemberStatus("left")).toBe(false);
    expect(isMemberStatus("kicked")).toBe(false);
    expect(isMemberStatus(undefined)).toBe(false);
  });
  it("normalizes chat ids and rejects junk", () => {
    expect(normalizeChatId("@aime_announcements")).toBe("@aime_announcements");
    expect(normalizeChatId("aimecommunity")).toBe("@aimecommunity");
    expect(normalizeChatId("-1001234567890")).toBe("-1001234567890");
    expect(normalizeChatId("not a chat!")).toBeNull();
    expect(normalizeChatId(null)).toBeNull();
  });
  it("fails closed when bot token missing / API errors", async () => {
    // No TELEGRAM_BOT_TOKEN in test env -> unavailable, never verified.
    const r = await verifyChatMembership("@aime_announcements", 123);
    expect(r.ok).toBe(false);
  });
});

describe("csv export safety", () => {
  it("neutralises formula injection and quotes", () => {
    expect(csvCell("=SUM(A1:A9)")).toBe(`"'=SUM(A1:A9)"`);
    expect(csvCell("@evil")).toBe(`"'@evil"`);
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(toCsv([{ a: 1, b: "=x" }])).toContain(`"'=x"`);
  });
});

describe("game rewards proportional (SQL mirror)", () => {
  it("low score earns low points, not full cap", () => {
    expect(pointsForScore("memory-match", 50)).toBe(2); // 50/1000*40
    expect(pointsForScore("memory-match", 1000)).toBe(40);
    expect(validateGameScore("memory-match", 1001, 20000).ok).toBe(false);
    expect(validateGameScore("memory-match", 500, 1000).ok).toBe(false); // too fast
  });
});
