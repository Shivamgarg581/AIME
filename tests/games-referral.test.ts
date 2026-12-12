import { describe, expect, it } from "vitest";
import {
  GAME_CATALOG,
  getGameById,
  pointsForScore,
  validateGameScore,
} from "../src/lib/games";
import {
  decideReferralAttribution,
  isQualifyingActivity,
  QUALIFYING_ACTIVITIES,
  REFERRAL_REWARD_CAP_POINTS,
  referralRewardPoints,
} from "../src/lib/referral";

const EXPECTED_GAME_IDS = [
  "memory-match",
  "reaction-rush",
  "trivia-blitz",
  "number-sequence",
  "word-scramble",
  "color-clash",
  "tap-targets",
  "math-sprint",
  "pattern-memory",
  "odd-one-out",
  "speed-sort",
  "emoji-match",
  "logic-grid",
  "typing-rush",
  "maze-runner",
];

describe("GAME_CATALOG", () => {
  it("contains exactly the 15 specified games", () => {
    expect(GAME_CATALOG).toHaveLength(15);
    expect(GAME_CATALOG.map((g) => g.id)).toEqual(EXPECTED_GAME_IDS);
  });

  it("every game is fully specified with sane caps", () => {
    for (const game of GAME_CATALOG) {
      expect(game.name.length).toBeGreaterThan(0);
      expect(game.description.length).toBeGreaterThan(0);
      expect(game.instructions.length).toBeGreaterThan(0);
      expect(game.maxScore).toBeGreaterThan(0);
      expect(game.minDurationMs).toBeGreaterThan(0);
      expect(game.maxPointsPerSession).toBeGreaterThan(0);
      expect(game.dailyRewardCap).toBeGreaterThanOrEqual(game.maxPointsPerSession);
    }
  });
});

describe("validateGameScore", () => {
  const game = getGameById("memory-match");
  if (!game) throw new Error("memory-match missing from catalog");

  it("awards full points for a perfect, plausible session", () => {
    const result = validateGameScore(game.id, game.maxScore, game.minDurationMs + 5000);
    expect(result.ok).toBe(true);
    expect(result.points).toBe(game.maxPointsPerSession);
    expect(result.cappedScore).toBe(game.maxScore);
  });

  it("awards proportional points", () => {
    const half = validateGameScore(game.id, game.maxScore / 2, game.minDurationMs + 5000);
    expect(half.ok).toBe(true);
    expect(half.points).toBe(Math.floor(game.maxPointsPerSession / 2));
  });

  it("rejects scores above the maximum", () => {
    const result = validateGameScore(game.id, game.maxScore + 1, game.minDurationMs + 5000);
    expect(result.ok).toBe(false);
    expect(result.points).toBe(0);
    expect(result.cappedScore).toBe(game.maxScore);
  });

  it("rejects impossibly fast completions", () => {
    const result = validateGameScore(game.id, game.maxScore, game.minDurationMs - 1);
    expect(result.ok).toBe(false);
    expect(result.points).toBe(0);
    expect(result.reason).toMatch(/faster/);
  });

  it("rejects unknown games and invalid scores", () => {
    expect(validateGameScore("not-a-game", 100, 60000).ok).toBe(false);
    expect(validateGameScore(game.id, -5, 60000).ok).toBe(false);
    expect(validateGameScore(game.id, 10.5, 60000).ok).toBe(false);
    expect(validateGameScore(game.id, 100, 0).ok).toBe(false);
  });

  it("points never exceed the per-session cap", () => {
    for (const g of GAME_CATALOG) {
      expect(pointsForScore(g.id, g.maxScore)).toBe(g.maxPointsPerSession);
      expect(pointsForScore(g.id, g.maxScore * 10)).toBeLessThanOrEqual(
        g.maxPointsPerSession,
      );
      expect(pointsForScore(g.id, 0)).toBe(0);
    }
    expect(pointsForScore("not-a-game", 100)).toBe(0);
  });
});

describe("referral attribution", () => {
  it("records a valid referral as pending", () => {
    const decision = decideReferralAttribution({
      newUserId: "user-2",
      referralCode: "ABC123",
      referrerId: "user-1",
      alreadyReferred: false,
    });
    expect(decision.status).toBe("pending");
  });

  it("rejects self-referral, including across id types", () => {
    expect(
      decideReferralAttribution({
        newUserId: "user-1",
        referralCode: "ABC123",
        referrerId: "user-1",
        alreadyReferred: false,
      }).status,
    ).toBe("rejected");
    expect(
      decideReferralAttribution({
        newUserId: 42,
        referralCode: "ABC123",
        referrerId: "42",
        alreadyReferred: false,
      }).status,
    ).toBe("rejected");
  });

  it("rejects duplicate attribution", () => {
    const decision = decideReferralAttribution({
      newUserId: "user-2",
      referralCode: "ABC123",
      referrerId: "user-1",
      alreadyReferred: true,
    });
    expect(decision.status).toBe("rejected");
    expect(decision.reason).toMatch(/already/);
  });

  it("rejects missing codes and unknown referrers", () => {
    expect(
      decideReferralAttribution({
        newUserId: "user-2",
        referralCode: null,
        referrerId: null,
        alreadyReferred: false,
      }).status,
    ).toBe("rejected");
    expect(
      decideReferralAttribution({
        newUserId: "user-2",
        referralCode: "NOPE",
        referrerId: null,
        alreadyReferred: false,
      }).status,
    ).toBe("rejected");
  });

  it("has qualifying activities and caps rewards", () => {
    expect(QUALIFYING_ACTIVITIES.length).toBeGreaterThan(0);
    expect(isQualifyingActivity(QUALIFYING_ACTIVITIES[0].id)).toBe(true);
    expect(isQualifyingActivity("just-opened-the-app")).toBe(false);
    expect(referralRewardPoints(100)).toBe(100);
    expect(referralRewardPoints(100000)).toBe(REFERRAL_REWARD_CAP_POINTS);
    expect(referralRewardPoints(0)).toBe(0);
    expect(referralRewardPoints(-50)).toBe(0);
  });
});
