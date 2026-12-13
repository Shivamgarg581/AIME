/**
 * Community-reserve allocation estimates.
 *
 * A user's estimated share is based on their VERIFIED points as a fraction
 * of ALL eligible community points, applied to the actual community reserve.
 * It is never derived from a token price (no AIME token exists yet) and it
 * is a scenario estimate, not a promise of payment.
 *
 * When there is no reserve or no eligible community points yet, the monetary
 * estimate is simply not available — we say so instead of inventing a number.
 */

/** Conservative scenario: 70% of the expected share. */
export const CONSERVATIVE_FACTOR = 0.7;
/** Optimistic scenario: 130% of the expected share. */
export const OPTIMISTIC_FACTOR = 1.3;

export interface EstimateInput {
  /** The user's verified (eligible) points. Pending points do not count. */
  userVerifiedPoints: number;
  /** Shown for context only; never included in the estimate. */
  userPendingPoints?: number;
  /** Sum of verified points across all eligible community members. */
  totalEligibleCommunityPoints: number;
  /** Community reserve in integer minor units (e.g. paise). */
  communityReserveMinor: number;
  currency?: string;
}

export interface EstimateResult {
  /** User's share of eligible points, in basis points (10000 = 100%). */
  shareBps: number;
  /** Expected share of the reserve, integer minor units. */
  expectedMinor: number;
  /** Conservative scenario (70% of expected), integer minor units. */
  conservativeMinor: number;
  /** Optimistic scenario (130% of expected), integer minor units. */
  optimisticMinor: number;
  /** False when no monetary estimate can be made yet. */
  available: boolean;
  note: string;
}

function assertNonNegativeFinite(value: number, name: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number, got ${value}`);
  }
}

export function estimateAllocation(input: EstimateInput): EstimateResult {
  const {
    userVerifiedPoints,
    userPendingPoints = 0,
    totalEligibleCommunityPoints,
    communityReserveMinor,
  } = input;

  assertNonNegativeFinite(userVerifiedPoints, "userVerifiedPoints");
  assertNonNegativeFinite(userPendingPoints, "userPendingPoints");
  assertNonNegativeFinite(totalEligibleCommunityPoints, "totalEligibleCommunityPoints");
  if (!Number.isSafeInteger(communityReserveMinor) || communityReserveMinor < 0) {
    throw new RangeError(
      `communityReserveMinor must be a non-negative safe integer, got ${communityReserveMinor}`,
    );
  }

  if (communityReserveMinor <= 0 || totalEligibleCommunityPoints <= 0) {
    return {
      shareBps:
        totalEligibleCommunityPoints > 0
          ? Math.min(
              10000,
              Math.floor((userVerifiedPoints / totalEligibleCommunityPoints) * 10000),
            )
          : 0,
      expectedMinor: 0,
      conservativeMinor: 0,
      optimisticMinor: 0,
      available: false,
      note: "Monetary estimate not yet available: the community reserve has not been funded from actual revenue yet, or there are no eligible community points yet. Points have value only from real settled revenue.",
    };
  }

  // Cap the share at 100% in case of inconsistent inputs
  // (user points greater than the community total).
  const share = Math.min(1, userVerifiedPoints / totalEligibleCommunityPoints);
  const shareBps = Math.floor(share * 10000);

  let expectedMinor: number;
  if (
    Number.isSafeInteger(userVerifiedPoints) &&
    Number.isSafeInteger(totalEligibleCommunityPoints)
  ) {
    // Exact integer math, rounded down so we never overstate the share.
    const cappedUser = Math.min(userVerifiedPoints, totalEligibleCommunityPoints);
    expectedMinor = Number(
      (BigInt(communityReserveMinor) * BigInt(cappedUser)) /
        BigInt(totalEligibleCommunityPoints),
    );
  } else {
    expectedMinor = Math.floor(communityReserveMinor * share);
  }

  return {
    shareBps,
    expectedMinor,
    conservativeMinor: Math.floor(expectedMinor * CONSERVATIVE_FACTOR),
    optimisticMinor: Math.floor(expectedMinor * OPTIMISTIC_FACTOR),
    available: true,
    note: "Scenario estimate only, based on verified points as a share of all eligible community points applied to the current community reserve. Pending points are excluded. The final allocation may differ and is based on real settled revenue.",
  };
}

/** Simple points projection: daily points multiplied by number of days. */
export function projectPoints(input: { dailyPoints: number; days: number }): number {
  assertNonNegativeFinite(input.dailyPoints, "dailyPoints");
  assertNonNegativeFinite(input.days, "days");
  return Math.floor(input.dailyPoints * input.days);
}
