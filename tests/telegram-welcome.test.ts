import { describe, it, expect } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { buildWelcomeCaption, welcomeKeyboard } from "@/lib/telegram-bot";

describe("bot welcome", () => {
  it("new user caption is short and benefit-first", () => {
    const caption = buildWelcomeCaption({ firstName: "Shivam" });
    expect(caption).toContain("Welcome to AIME, Shivam!");
    expect(caption).toContain("Season 1 Airdrop is LIVE");
    expect(caption.split("\n").length).toBeLessThanOrEqual(8);
    expect(caption.length).toBeLessThan(400);
    expect(caption).not.toContain("No guaranteed");
  });

  it("returning user caption is personal with real balance", () => {
    const caption = buildWelcomeCaption({ firstName: "Shivam", returning: true, pointsBalance: 289 });
    expect(caption).toContain("Welcome back, Shivam!");
    expect(caption).toContain("289 PTS");
    expect(caption.split("\n").length).toBeLessThanOrEqual(8);
  });

  it("escapes HTML in names and clamps bad balances", () => {
    const caption = buildWelcomeCaption({ firstName: "<b>x</b>", returning: true, pointsBalance: -5 });
    expect(caption).not.toContain("<b>x</b>");
    expect(caption).toContain("0 PTS");
  });

  it("button hierarchy: one full-width primary, then pairs", () => {
    const kb = welcomeKeyboard(undefined, false).inline_keyboard;
    expect(kb[0]).toHaveLength(1);
    expect(kb[0][0].text).toContain("Join Airdrop");
    expect(kb.slice(1).every((row) => row.length === 2)).toBe(true);
    const returning = welcomeKeyboard(undefined, true).inline_keyboard;
    expect(returning[0][0].text).toContain("Continue Earning");
  });

  it("uses one small 320px mascot, no separate sticker", () => {
    const src = readFileSync("src/lib/telegram-bot.ts", "utf8");
    expect(src).toContain("aime-welcome-small.mp4");
    expect(src).toContain("width: 320");
    expect(src).not.toContain("sendSticker");
    expect(statSync("public/designer/aime-welcome-small.mp4").size)
      .toBeLessThan(statSync("public/designer/aime-welcome.mp4").size);
  });

  it("webhook personalises returning users from DB", () => {
    const src = readFileSync("src/app/api/telegram/webhook/route.ts", "utf8");
    expect(src).toContain("points_balance");
    expect(src).toContain("returning: true");
  });
});
