import { describe, expect, it } from "vitest";
import {
  estimatedRevenueMinor,
  fundingProgress,
  shouldRecordPendingRevenue,
  sumEstimatedUsd,
} from "../src/lib/ads/revenue";

describe("Monetag revenue tracking", () => {
  it("converts estimated USD to cents, sub-cent stays 0", () => {
    expect(estimatedRevenueMinor(0.02)).toBe(2);
    expect(estimatedRevenueMinor(0.004)).toBe(0);
    expect(estimatedRevenueMinor(0)).toBe(0);
    expect(estimatedRevenueMinor(-1)).toBe(0);
    expect(estimatedRevenueMinor(Number.NaN)).toBe(0);
  });
  it("only >=1 cent estimates get a pending revenue row", () => {
    expect(shouldRecordPendingRevenue(0.01)).toBe(true);
    expect(shouldRecordPendingRevenue(0.004)).toBe(false) // rounds to 0 cents;
  });
  it("sums exact estimated_price from ad_events metadata", () => {
    expect(sumEstimatedUsd([
      { metadata: { estimatedPriceUsd: 0.004 } },
      { metadata: { estimatedPriceUsd: 0.006 } },
      { metadata: {} },
      { metadata: null },
      {},
    ])).toBeCloseTo(0.01);
  });
  it("funding progress vs $5 Monetag payout threshold", () => {
    const f = fundingProgress({ estimatedPendingUsd: 2.5, settledUsd: 0 });
    expect(f.monetagPayoutThresholdUsd).toBe(5);
    expect(f.payoutProgressPercent).toBe(50);
    expect(f.targetSol).toBe(0.005);
    expect(fundingProgress({ estimatedPendingUsd: 99, settledUsd: 5 }).payoutProgressPercent).toBe(100);
  });
});
