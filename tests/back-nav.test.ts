import { describe, expect, it } from "vitest";
import { backFallbackFor, BACK_FALLBACKS } from "@/lib/back-nav";

describe("back navigation policy", () => {
  it("covers sub-pages that had no back button", () => {
    for (const p of ["/app/achievements", "/app/marketplace", "/app/privacy", "/app/referrals", "/app/roadmap", "/app/settings", "/app/terms"]) {
      expect(backFallbackFor(p)?.href).toMatch(/^\/app/);
    }
  });
  it("does not add a button to tabs or pages with their own header", () => {
    for (const p of ["/app", "/app/earn", "/app/play", "/app/airdrop", "/app/profile", "/app/earn/ads", "/app/wallet", "/app/notifications", "/app/onboarding"]) {
      expect(backFallbackFor(p)).toBeNull();
    }
  });
  it("every fallback is a real tab route", () => {
    const tabs = ["/app", "/app/earn", "/app/play", "/app/airdrop", "/app/profile"];
    for (const v of Object.values(BACK_FALLBACKS)) expect(tabs).toContain(v.href);
  });
});
