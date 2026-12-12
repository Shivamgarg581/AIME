import { describe, expect, it } from "vitest";
import { IdempotencyStore, makeIdempotencyKey } from "../src/lib/idempotency";
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  levelForPoints,
  LEVELS,
  type UserStats,
} from "../src/lib/levels";

describe("IdempotencyStore", () => {
  it("executes once and reports duplicates", async () => {
    const store = new IdempotencyStore();
    let calls = 0;
    const fn = async () => {
      calls++;
      return { points: 50 };
    };
    const first = await store.executeOnce("key-1", fn);
    const second = await store.executeOnce("key-1", fn);
    expect(calls).toBe(1);
    expect(first).toEqual({ result: { points: 50 }, duplicate: false });
    expect(second).toEqual({ result: { points: 50 }, duplicate: true });
  });

  it("concurrent same-key calls share one execution", async () => {
    const store = new IdempotencyStore();
    let calls = 0;
    const fn = async () => {
      calls++;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return calls;
    };
    const [a, b, c] = await Promise.all([
      store.executeOnce("key-2", fn),
      store.executeOnce("key-2", fn),
      store.executeOnce("key-2", fn),
    ]);
    expect(calls).toBe(1);
    expect([a.duplicate, b.duplicate, c.duplicate].filter(Boolean)).toHaveLength(2);
    expect(a.result).toBe(1);
    expect(b.result).toBe(1);
    expect(c.result).toBe(1);
  });

  it("different keys execute independently", async () => {
    const store = new IdempotencyStore();
    let calls = 0;
    const fn = async () => ++calls;
    await store.executeOnce("a", fn);
    await store.executeOnce("b", fn);
    expect(calls).toBe(2);
  });

  it("releases the key when execution fails, allowing retry", async () => {
    const store = new IdempotencyStore();
    let calls = 0;
    const flaky = async () => {
      calls++;
      if (calls === 1) throw new Error("boom");
      return "ok";
    };
    await expect(store.executeOnce("key-3", flaky)).rejects.toThrow("boom");
    const retry = await store.executeOnce("key-3", flaky);
    expect(retry).toEqual({ result: "ok", duplicate: false });
    expect(calls).toBe(2);
  });

  it("builds unambiguous keys", () => {
    expect(makeIdempotencyKey(["game", 42, "session-1"])).toBe(
      makeIdempotencyKey(["game", 42, "session-1"]),
    );
    expect(makeIdempotencyKey(["ab", "c"])).not.toBe(makeIdempotencyKey(["a", "bc"]));
    expect(() => makeIdempotencyKey([])).toThrow();
    expect(() => makeIdempotencyKey([""])).toThrow();
  });
});

describe("levels", () => {
  it("runs from Explorer to Genesis Champion with rising thresholds", () => {
    expect(LEVELS[0].name).toBe("Explorer");
    expect(LEVELS[0].minPoints).toBe(0);
    expect(LEVELS[LEVELS.length - 1].name).toBe("Genesis Champion");
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].minPoints).toBeGreaterThan(LEVELS[i - 1].minPoints);
    }
  });

  it("maps points to levels and progress", () => {
    expect(levelForPoints(0).current.name).toBe("Explorer");
    expect(levelForPoints(499).current.name).toBe("Explorer");
    expect(levelForPoints(500).current.name).toBe("Builder");
    const mid = levelForPoints(1250); // halfway from Builder (500) to Achiever (2000)
    expect(mid.current.name).toBe("Builder");
    expect(mid.next?.name).toBe("Achiever");
    expect(mid.pointsToNext).toBe(750);
    expect(mid.progressBps).toBe(5000);

    const top = levelForPoints(10_000_000);
    expect(top.current.name).toBe("Genesis Champion");
    expect(top.next).toBeNull();
    expect(top.pointsToNext).toBe(0);
    expect(top.progressBps).toBe(10000);
  });

  it("treats negative points as zero", () => {
    expect(levelForPoints(-100).current.name).toBe("Explorer");
  });
});

describe("achievements", () => {
  const emptyStats: UserStats = {
    totalPoints: 0,
    tasksCompleted: 0,
    gamesPlayed: 0,
    referralsQualified: 0,
    checkins: 0,
    streakDays: 0,
    walletConnected: false,
  };

  it("nothing is unlocked for a brand-new user", () => {
    const results = evaluateAchievements(emptyStats);
    expect(results).toHaveLength(ACHIEVEMENTS.length);
    expect(results.every((r) => !r.unlocked)).toBe(true);
  });

  it("unlocks based on stats and caps progress at the threshold", () => {
    const results = evaluateAchievements({
      totalPoints: 1500,
      tasksCompleted: 1,
      gamesPlayed: 60,
      referralsQualified: 0,
      checkins: 7,
      streakDays: 3,
      walletConnected: true,
    });
    const byId = new Map(results.map((r) => [r.achievement.id, r]));
    expect(byId.get("first-steps")?.unlocked).toBe(true);
    expect(byId.get("rising-star")?.unlocked).toBe(true);
    expect(byId.get("point-master")?.unlocked).toBe(false);
    expect(byId.get("task-starter")?.unlocked).toBe(true);
    expect(byId.get("arcade-regular")?.unlocked).toBe(true);
    expect(byId.get("arcade-regular")?.progress).toBe(50); // capped at threshold
    expect(byId.get("connector")?.unlocked).toBe(false);
    expect(byId.get("consistent")?.unlocked).toBe(true);
    expect(byId.get("on-fire")?.unlocked).toBe(false);
    expect(byId.get("wallet-ready")?.unlocked).toBe(true);
  });
});
