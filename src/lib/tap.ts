/**
 * Tap & Earn rules — shared client/server constants + pure validation.
 * The server (submit_taps RPC, migration 0009) is authoritative: energy,
 * rate, daily caps and points are all decided there. These helpers mirror
 * the same rules for UI display and unit tests; never trust the client.
 */
export const TAP = {
  maxEnergy: 500,
  /** 1 energy regenerates every 3 seconds (full refill ≈ 25 minutes). */
  energyRegenSeconds: 3,
  /** 10 accepted taps = 1 point. */
  tapsPerPoint: 10,
  dailyTapCap: 2000,
  dailyPointCap: 200,
  maxBatchTaps: 100,
  /** Anti-bot: sustained rate above this is rejected server-side. */
  maxTapsPerSecond: 12,
  /** Burst allowance so a normal fast batch after a pause is not rejected. */
  burstAllowance: 30,
} as const;

/** Energy after regeneration, capped at maxEnergy. */
export function regeneratedEnergy(
  energy: number,
  updatedAtMs: number,
  nowMs: number,
): number {
  const gained = Math.floor(
    Math.max(0, nowMs - updatedAtMs) / 1000 / TAP.energyRegenSeconds,
  );
  return Math.min(TAP.maxEnergy, Math.max(0, energy) + gained);
}

/** Max taps the server accepts for a batch arriving `elapsedMs` after the last. */
export function maxTapsForElapsed(elapsedMs: number): number {
  const seconds = Math.max(0, elapsedMs) / 1000;
  return TAP.burstAllowance + Math.floor(seconds * TAP.maxTapsPerSecond);
}

export interface TapBatchVerdict {
  ok: boolean;
  reason?: string;
  /** Taps that count (0 when rejected for rate abuse). */
  accepted: number;
  points: number;
}

/**
 * Validate one tap batch against energy, rate and daily caps.
 * Points use cumulative daily taps so fractional progress is not lost:
 * points = floor((tapsToday+accepted)/10) - floor(tapsToday/10).
 */
export function validateTapBatch(input: {
  taps: number;
  energy: number;
  tapsToday: number;
  pointsToday: number;
  elapsedMs: number;
}): TapBatchVerdict {
  const { taps, energy, tapsToday, pointsToday, elapsedMs } = input;
  if (!Number.isSafeInteger(taps) || taps <= 0 || taps > TAP.maxBatchTaps)
    return { ok: false, reason: `taps must be 1-${TAP.maxBatchTaps}`, accepted: 0, points: 0 };
  if (taps > maxTapsForElapsed(elapsedMs))
    return { ok: false, reason: "tap rate too fast — batch rejected", accepted: 0, points: 0 };
  const accepted = Math.max(
    0,
    Math.min(taps, energy, TAP.dailyTapCap - tapsToday),
  );
  const rawPoints =
    Math.floor((tapsToday + accepted) / TAP.tapsPerPoint) -
    Math.floor(tapsToday / TAP.tapsPerPoint);
  const points = Math.max(0, Math.min(rawPoints, TAP.dailyPointCap - pointsToday));
  return { ok: true, accepted, points };
}
