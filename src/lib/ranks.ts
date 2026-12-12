/**
 * Designer 11-tier rank ladder (aime_points_ledger_ranks.html), bound to real
 * verified points. Tier names/order are the designer's; thresholds are the
 * configurable ladder used by the ledger/analytics screens. Sub-divisions
 * (I–IV) are quartiles of progress through the current tier, e.g. "Gold IV".
 */
export interface RankTier { tier: number; name: string; minPoints: number }
export const RANK_TIERS: readonly RankTier[] = [
  { tier: 1, name: "Explorer", minPoints: 0 },
  { tier: 2, name: "Starter", minPoints: 100 },
  { tier: 3, name: "Bronze", minPoints: 500 },
  { tier: 4, name: "Silver", minPoints: 2000 },
  { tier: 5, name: "Gold", minPoints: 5000 },
  { tier: 6, name: "Platinum", minPoints: 10000 },
  { tier: 7, name: "Diamond", minPoints: 25000 },
  { tier: 8, name: "Elite", minPoints: 50000 },
  { tier: 9, name: "Master", minPoints: 100000 },
  { tier: 10, name: "Legend", minPoints: 250000 },
  { tier: 11, name: "Genesis Champion", minPoints: 500000 },
] as const;

const ROMAN = ["I", "II", "III", "IV"] as const;

export interface RankProgress {
  current: RankTier;
  next: RankTier | null;
  /** e.g. "Gold IV" (top tier has no subdivision). */
  label: string;
  pointsToNext: number;
  /** 0–100 progress through the current tier. */
  progressPct: number;
}

export function rankForPoints(points: number): RankProgress {
  const safe = Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
  let current: RankTier = RANK_TIERS[0];
  let next: RankTier | null = null;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safe >= RANK_TIERS[i].minPoints) { current = RANK_TIERS[i]; next = RANK_TIERS[i + 1] ?? null; }
    else break;
  }
  if (!next) return { current, next: null, label: current.name, pointsToNext: 0, progressPct: 100 };
  const span = next.minPoints - current.minPoints;
  const frac = span > 0 ? Math.min(1, (safe - current.minPoints) / span) : 1;
  const sub = ROMAN[Math.min(3, Math.floor(frac * 4))];
  return {
    current, next,
    label: `${current.name} ${sub}`,
    pointsToNext: next.minPoints - safe,
    progressPct: Math.round(frac * 100),
  };
}
