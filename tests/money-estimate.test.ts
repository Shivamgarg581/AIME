import { describe, expect, it } from "vitest";
import {
  allocateRevenue,
  DEFAULT_ALLOCATION_BPS,
  formatMinor,
} from "../src/lib/money";
import {
  CONSERVATIVE_FACTOR,
  estimateAllocation,
  OPTIMISTIC_FACTOR,
  projectPoints,
} from "../src/lib/estimate";

describe("allocateRevenue", () => {
  it("default allocation is 50/25/15/10", () => {
    expect(DEFAULT_ALLOCATION_BPS).toEqual({
      community: 5000,
      business: 2500,
      operations: 1500,
      security: 1000,
    });
    expect(allocateRevenue(10000, DEFAULT_ALLOCATION_BPS)).toEqual({
      community: 5000,
      business: 2500,
      operations: 1500,
      security: 1000,
    });
  });

  it("parts always sum exactly to the amount, including odd amounts", () => {
    for (const amount of [0, 1, 2, 3, 7, 99, 101, 999, 12345, 999999, 1000003]) {
      const parts = allocateRevenue(amount, DEFAULT_ALLOCATION_BPS);
      const sum =
        parts.community + parts.business + parts.operations + parts.security;
      expect(sum).toBe(amount);
      for (const value of Object.values(parts)) {
        expect(Number.isSafeInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("uses largest remainder for a single minor unit", () => {
    // 1 unit at 50/25/15/10: community has the largest remainder.
    expect(allocateRevenue(1, DEFAULT_ALLOCATION_BPS)).toEqual({
      community: 1,
      business: 0,
      operations: 0,
      security: 0,
    });
    // 3 units: exact shares 1.5/0.75/0.45/0.3 -> floors 1/0/0/0,
    // leftover 2 go to business (0.75) then community (0.5).
    expect(allocateRevenue(3, DEFAULT_ALLOCATION_BPS)).toEqual({
      community: 2,
      business: 1,
      operations: 0,
      security: 0,
    });
  });

  it("supports custom splits including a zero bucket", () => {
    const parts = allocateRevenue(101, {
      community: 10000,
      business: 0,
      operations: 0,
      security: 0,
    });
    expect(parts).toEqual({ community: 101, business: 0, operations: 0, security: 0 });
  });

  it("rejects invalid amounts and bps that do not sum to 10000", () => {
    expect(() => allocateRevenue(-1, DEFAULT_ALLOCATION_BPS)).toThrow(RangeError);
    expect(() => allocateRevenue(10.5, DEFAULT_ALLOCATION_BPS)).toThrow(RangeError);
    expect(() =>
      allocateRevenue(100, { community: 5000, business: 2500, operations: 1500, security: 999 }),
    ).toThrow(RangeError);
    expect(() =>
      allocateRevenue(100, { community: -100, business: 5100, operations: 2500, security: 2500 }),
    ).toThrow(RangeError);
  });

  it("formats minor units", () => {
    expect(formatMinor(12345, "INR")).toContain("123.45");
    expect(formatMinor(0, "INR")).toContain("0.00");
    expect(formatMinor(100, "USD")).toContain("1.00");
  });
});

describe("estimateAllocation", () => {
  it("computes share from verified points over total community points", () => {
    const result = estimateAllocation({
      userVerifiedPoints: 1000,
      totalEligibleCommunityPoints: 100000,
      communityReserveMinor: 500000, // ₹5,000.00 reserve
    });
    expect(result.available).toBe(true);
    expect(result.shareBps).toBe(100); // 1%
    expect(result.expectedMinor).toBe(5000); // 1% of reserve
    expect(result.conservativeMinor).toBe(Math.floor(5000 * CONSERVATIVE_FACTOR));
    expect(result.optimisticMinor).toBe(Math.floor(5000 * OPTIMISTIC_FACTOR));
    expect(CONSERVATIVE_FACTOR).toBe(0.7);
    expect(OPTIMISTIC_FACTOR).toBe(1.3);
  });

  it("uses total community points, not just the user's own balance", () => {
    const smallCommunity = estimateAllocation({
      userVerifiedPoints: 1000,
      totalEligibleCommunityPoints: 10000,
      communityReserveMinor: 100000,
    });
    const bigCommunity = estimateAllocation({
      userVerifiedPoints: 1000,
      totalEligibleCommunityPoints: 1000000,
      communityReserveMinor: 100000,
    });
    expect(smallCommunity.expectedMinor).toBe(10000);
    expect(bigCommunity.expectedMinor).toBe(100);
    expect(bigCommunity.expectedMinor).toBeLessThan(smallCommunity.expectedMinor);
  });

  it("excludes pending points", () => {
    const withPending = estimateAllocation({
      userVerifiedPoints: 1000,
      userPendingPoints: 900000,
      totalEligibleCommunityPoints: 100000,
      communityReserveMinor: 500000,
    });
    expect(withPending.expectedMinor).toBe(5000);
  });

  it("is unavailable when the reserve is zero", () => {
    const result = estimateAllocation({
      userVerifiedPoints: 1000,
      totalEligibleCommunityPoints: 100000,
      communityReserveMinor: 0,
    });
    expect(result.available).toBe(false);
    expect(result.expectedMinor).toBe(0);
    expect(result.note).toMatch(/not yet available/i);
  });

  it("is unavailable when there are no eligible community points", () => {
    const result = estimateAllocation({
      userVerifiedPoints: 0,
      totalEligibleCommunityPoints: 0,
      communityReserveMinor: 500000,
    });
    expect(result.available).toBe(false);
    expect(result.shareBps).toBe(0);
    expect(result.expectedMinor).toBe(0);
  });

  it("never estimates more than the whole reserve", () => {
    const result = estimateAllocation({
      userVerifiedPoints: 200000, // inconsistent: more than the total
      totalEligibleCommunityPoints: 100000,
      communityReserveMinor: 500000,
    });
    expect(result.shareBps).toBe(10000);
    expect(result.expectedMinor).toBe(500000);
  });

  it("rejects negative inputs", () => {
    expect(() =>
      estimateAllocation({
        userVerifiedPoints: -1,
        totalEligibleCommunityPoints: 100,
        communityReserveMinor: 100,
      }),
    ).toThrow(RangeError);
  });

  it("projects points simply", () => {
    expect(projectPoints({ dailyPoints: 120, days: 30 })).toBe(3600);
    expect(projectPoints({ dailyPoints: 0, days: 30 })).toBe(0);
  });
});
