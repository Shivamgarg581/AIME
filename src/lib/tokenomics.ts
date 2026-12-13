/**
 * Approved AIME tokenomics plan (owner approved 13 Dec 2026).
 * PLAN ONLY: approval authorizes no treasury transfer, liquidity pool,
 * authority change, or SOL spend. All 1B AIME currently sit in the
 * owner treasury ATA; allocations below are earmarks, not movements.
 */
export const AIME_TOTAL_SUPPLY = 1_000_000_000;
export const AIME_MINT = "HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9";
/** Proposed initial price TARGET only — not a market price. No trading exists. */
export const PRICE_TARGET_INR = 0.0001;
export const LIQUIDITY_TARGET_SOL = 2.5;

export const APPROVED_TOKENOMICS = [
  { key: "community", label: "Community rewards & airdrops", pct: 50, tokens: 500_000_000, color: "bg-brand-lime", vesting: "Released across multiple airdrop seasons (below), never all at once" },
  { key: "treasury", label: "Ecosystem treasury", pct: 20, tokens: 200_000_000, color: "bg-brand-violet", vesting: "Held in treasury; spends only with owner approval, reported publicly" },
  { key: "liquidity", label: "Future liquidity", pct: 10, tokens: 100_000_000, color: "bg-brand-cyan", vesting: "Locked until a funded DEX pool is approved; paired with revenue-funded SOL" },
  { key: "development", label: "Development", pct: 10, tokens: 100_000_000, color: "bg-brand-gold", vesting: "6-month cliff, then linear monthly over 24 months (plan)" },
  { key: "founder", label: "Founder", pct: 5, tokens: 50_000_000, color: "bg-pink-400", vesting: "12-month cliff, then linear monthly over 36 months (plan)" },
  { key: "partnerships", label: "Partnerships", pct: 5, tokens: 50_000_000, color: "bg-emerald-400", vesting: "Released per signed partnership, reported publicly" },
] as const;

export const VESTING_PLAN = [
  { bucket: "Founder (50M)", cliffMonths: 12, linearMonths: 36, note: "Nothing unlocks in year 1; then ~1.39M/month. Plan only — no on-chain vesting contract yet." },
  { bucket: "Development (100M)", cliffMonths: 6, linearMonths: 24, note: "Nothing unlocks in first 6 months; then ~4.17M/month for development costs. Plan only." },
  { bucket: "Community (500M)", cliffMonths: 0, linearMonths: 0, note: "Season-based release below; unclaimed season tokens roll into later seasons." },
] as const;

/** Multi-season community distribution plan (shares of the 500M pool). */
export const SEASON_PLAN = [
  { season: "Season 1 (Genesis)", sharePct: 10, tokens: 50_000_000, note: "First snapshot after rules published + anti-fraud review" },
  { season: "Season 2", sharePct: 15, tokens: 75_000_000, note: "Growth season; criteria published before snapshot" },
  { season: "Season 3", sharePct: 20, tokens: 100_000_000, note: "Ecosystem season" },
  { season: "Season 4", sharePct: 25, tokens: 125_000_000, note: "Maturity season" },
  { season: "Future seasons / reserve", sharePct: 30, tokens: 150_000_000, note: "Long-term community reserve, released season by season" },
] as const;

export interface LiquidityProgress {
  targetSol: number;
  treasurySol: number | null; // read-only RPC balance; null = unavailable
  settledRevenueUsd: number;
  /** SOL actually earmarked for liquidity from settled revenue (0 until converted+approved). */
  earmarkedSol: number;
  pct: number;
  note: string;
}

/**
 * Honest liquidity funding progress. Treasury SOL is the owner's wallet
 * balance (includes personal remainder — NOT automatically liquidity
 * funding), so progress counts only SOL earmarked from settled revenue.
 * Earmarked stays 0 until revenue settles, is converted, and owner approves.
 */
export function liquidityProgress(input: {
  treasurySol: number | null;
  settledRevenueUsd: number;
  earmarkedSol?: number;
}): LiquidityProgress {
  const earmarkedSol = Math.max(0, input.earmarkedSol ?? 0);
  return {
    targetSol: LIQUIDITY_TARGET_SOL,
    treasurySol: input.treasurySol,
    settledRevenueUsd: Math.max(0, input.settledRevenueUsd || 0),
    earmarkedSol,
    pct: Math.min(100, (earmarkedSol / LIQUIDITY_TARGET_SOL) * 100),
    note: earmarkedSol > 0
      ? "Earmarked from settled revenue with owner approval."
      : "No SOL earmarked yet. Liquidity will be funded from settled ad/sponsor revenue — no pool exists and AIME is not tradable yet.",
  };
}

export function tokenomicsTotalsOk(): boolean {
  const pct = APPROVED_TOKENOMICS.reduce((s, a) => s + a.pct, 0);
  const tokens = APPROVED_TOKENOMICS.reduce((s, a) => s + a.tokens, 0);
  const seasons = SEASON_PLAN.reduce((s, a) => s + a.tokens, 0);
  return pct === 100 && tokens === AIME_TOTAL_SUPPLY && seasons === 500_000_000;
}
