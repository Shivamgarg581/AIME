/**
 * Referral attribution rules.
 *
 * A referral starts as "pending": nobody earns anything until the new user
 * completes a qualifying activity. Self-referrals and second attributions
 * for the same user are rejected outright.
 */

export type ReferralStatus = "pending" | "rejected";

export interface ReferralDecision {
  status: ReferralStatus;
  reason: string;
}

export interface ReferralAttributionInput {
  newUserId: string | number;
  referralCode: string | null | undefined;
  /** Id of the user who owns the referral code, or null if unknown. */
  referrerId: string | number | null;
  /** True if the new user was already attributed to some referrer. */
  alreadyReferred: boolean;
}

export function decideReferralAttribution(
  input: ReferralAttributionInput,
): ReferralDecision {
  const code = input.referralCode?.trim();
  if (!code) {
    return { status: "rejected", reason: "no referral code provided" };
  }
  if (input.referrerId === null || input.referrerId === undefined) {
    return { status: "rejected", reason: "referral code does not belong to any user" };
  }
  if (String(input.referrerId) === String(input.newUserId)) {
    return { status: "rejected", reason: "self-referral is not allowed" };
  }
  if (input.alreadyReferred) {
    return {
      status: "rejected",
      reason: "user was already attributed to a referrer",
    };
  }
  return {
    status: "pending",
    reason: "referral recorded; reward unlocks after a qualifying activity",
  };
}

export interface QualifyingActivity {
  id: string;
  label: string;
  description: string;
}

/**
 * Activities that turn a pending referral into a qualified one.
 * Merely opening the app or creating an account does not qualify.
 */
export const QUALIFYING_ACTIVITIES: readonly QualifyingActivity[] = [
  {
    id: "complete-first-task",
    label: "Complete first task",
    description: "Finish and get verified on any earning task.",
  },
  {
    id: "play-first-game",
    label: "Play first game",
    description: "Finish a full game session with a valid score.",
  },
  {
    id: "checkin-3-days",
    label: "Check in on 3 different days",
    description: "Daily check-in on three separate days.",
  },
  {
    id: "connect-wallet",
    label: "Connect a wallet",
    description: "Link and verify ownership of a Solana wallet address.",
  },
] as const;

export type QualifyingActivityId = (typeof QUALIFYING_ACTIVITIES)[number]["id"];

export function isQualifyingActivity(id: string): boolean {
  return QUALIFYING_ACTIVITIES.some((activity) => activity.id === id);
}

/** Hard cap on points a single qualified referral can pay the referrer. */
export const REFERRAL_REWARD_CAP_POINTS = 500;

/**
 * Referral reward for a given base amount, floored and capped.
 * Non-positive or non-finite bases earn 0.
 */
export function referralRewardPoints(base: number): number {
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Math.min(Math.floor(base), REFERRAL_REWARD_CAP_POINTS);
}
