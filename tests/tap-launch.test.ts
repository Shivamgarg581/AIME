import { describe, expect, it } from "vitest";
import { TAP, regeneratedEnergy, validateTapBatch } from "@/lib/tap";
import {
  COMMUNITY_POOL_TOKENS, PROPOSED_TOKENOMICS,
  estimateTokenAllocation, eligibilityCriteria, launchChecklist,
} from "@/lib/launch";

describe("tap & earn rules", () => {
  it("regenerates energy capped at max", () => {
    expect(regeneratedEnergy(0, 0, 30_000)).toBe(10);
    expect(regeneratedEnergy(499, 0, 3_600_000)).toBe(TAP.maxEnergy);
  });
  it("credits 1 point per 10 taps with cumulative fractions", () => {
    const a = validateTapBatch({ taps: 25, energy: 500, tapsToday: 0, pointsToday: 0, elapsedMs: 10_000 });
    expect(a).toMatchObject({ ok: true, accepted: 25, points: 2 });
    const b = validateTapBatch({ taps: 5, energy: 475, tapsToday: 25, pointsToday: 2, elapsedMs: 10_000 });
    expect(b.points).toBe(1); // 25+5=30 taps -> 3rd point
  });
  it("rejects bot-rate batches and caps by energy/daily limits", () => {
    const fast = validateTapBatch({ taps: 100, energy: 500, tapsToday: 0, pointsToday: 0, elapsedMs: 100 });
    expect(fast.ok).toBe(false);
    expect(fast.points).toBe(0);
    const capped = validateTapBatch({ taps: 50, energy: 10, tapsToday: 1995, pointsToday: 199, elapsedMs: 60_000 });
    expect(capped.accepted).toBe(5);
    expect(capped.points).toBe(1);
  });
});

describe("proposed tokenomics estimate", () => {
  it("allocations sum to 100% with 50% community pool", () => {
    expect(PROPOSED_TOKENOMICS.reduce((s, a) => s + a.pct, 0)).toBe(100);
    expect(COMMUNITY_POOL_TOKENS).toBe(500_000_000);
  });
  it("estimates pro-rata and stays unavailable with no eligible points", () => {
    expect(estimateTokenAllocation({ userVerifiedPoints: 100, totalEligibleCommunityPoints: 0 }).available).toBe(false);
    const est = estimateTokenAllocation({ userVerifiedPoints: 250, totalEligibleCommunityPoints: 1000 });
    expect(est.estimatedTokens).toBe(125_000_000);
    expect(est.shareBps).toBe(2500);
    expect(est.note).toMatch(/approved tokenomics plan/i);
    expect(est.note).toMatch(/not a guaranteed|scenario/i);
  });
});

describe("eligibility + checklist", () => {
  it("requires active account, points and verified wallet", () => {
    expect(eligibilityCriteria({ accountActive: true, verifiedPoints: 10, walletVerified: true, walletLinked: true }).eligible).toBe(true);
    const no = eligibilityCriteria({ accountActive: true, verifiedPoints: 10, walletVerified: false, walletLinked: true });
    expect(no.eligible).toBe(false);
    expect(no.criteria.find((c) => c.key === "wallet")?.detail).toMatch(/verification/);
  });
  it("checklist reflects honest none states", () => {
    const list = launchChecklist({
      tokenDeployed: true, users: 3, settledRevenueMinor: 0, reserveMinor: 0,
      seasonActive: false, snapshotTaken: false, liquidityLive: false,
      exchangesListed: 0, treasurySol: 0.01688,
    });
    expect(list.find((c) => c.key === "token")?.done).toBe(true);
    expect(list.find((c) => c.key === "liquidity")?.detail).toMatch(/not tradable/);
    expect(list.find((c) => c.key === "revenue")?.done).toBe(false);
  });
});
