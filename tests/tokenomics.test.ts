import { describe, expect, it } from "vitest";
import {
  APPROVED_TOKENOMICS, SEASON_PLAN, liquidityProgress, tokenomicsTotalsOk,
} from "@/lib/tokenomics";

describe("approved tokenomics", () => {
  it("sums to 100% / 1B, seasons sum to 500M community pool", () => {
    expect(tokenomicsTotalsOk()).toBe(true);
    expect(APPROVED_TOKENOMICS[0]).toMatchObject({ pct: 50, tokens: 500_000_000 });
    expect(SEASON_PLAN.reduce((s, a) => s + a.sharePct, 0)).toBe(100);
  });
  it("liquidity progress honest zero until earmarked", () => {
    const p = liquidityProgress({ treasurySol: 0.01688, settledRevenueUsd: 0 });
    expect(p.pct).toBe(0);
    expect(p.earmarkedSol).toBe(0);
    expect(p.note).toContain("not tradable");
    expect(liquidityProgress({ treasurySol: null, settledRevenueUsd: 10, earmarkedSol: 1.25 }).pct).toBe(50);
  });
});
