/**
 * Airdrop / launch planning constants and pure estimators.
 *
 * Tokenomics below was APPROVED by owner 13 Dec 2026 as allocation PLAN
 * only (no transfers authorized). Canonical copy: lib/tokenomics.ts.
 * Estimates are scenario math only — never a promised allocation,
 * price, or payout date.
 */
export const AIME_SUPPLY = 1_000_000_000;

export const PROPOSED_TOKENOMICS = [
  { key: "community", label: "Community rewards and airdrops", pct: 50 },
  { key: "treasury", label: "Ecosystem treasury", pct: 20 },
  { key: "liquidity", label: "Future liquidity", pct: 10 },
  { key: "development", label: "Development", pct: 10 },
  { key: "founder", label: "Founder allocation", pct: 5 },
  { key: "partnerships", label: "Partnerships", pct: 5 },
] as const;

export const COMMUNITY_POOL_TOKENS =
  (AIME_SUPPLY * PROPOSED_TOKENOMICS[0].pct) / 100; // 500,000,000

export interface TokenAllocationEstimate {
  /** Share of eligible points, basis points. */
  shareBps: number;
  /** Estimated whole AIME from the approved-plan community pool (floor). */
  estimatedTokens: number;
  available: boolean;
  note: string;
}

/**
 * Estimated allocation = user verified points / total eligible points
 * × approved-plan community pool (50% of supply). Unavailable (0) until there
 * are eligible community points; never invents a number.
 */
export function estimateTokenAllocation(input: {
  userVerifiedPoints: number;
  totalEligibleCommunityPoints: number;
}): TokenAllocationEstimate {
  const user = Math.max(0, Math.floor(input.userVerifiedPoints || 0));
  const total = Math.max(0, Math.floor(input.totalEligibleCommunityPoints || 0));
  if (total <= 0 || user <= 0) {
    return {
      shareBps: 0,
      estimatedTokens: 0,
      available: false,
      note: "Estimate appears once eligible community points exist. Based on the approved tokenomics plan (50% community pool; plan only, no distribution yet); final allocation follows published snapshot rules.",
    };
  }
  const capped = Math.min(user, total);
  const estimatedTokens = Number(
    (BigInt(COMMUNITY_POOL_TOKENS) * BigInt(capped)) / BigInt(total),
  );
  return {
    shareBps: Math.floor((capped / total) * 10000),
    estimatedTokens,
    available: true,
    note: "Scenario estimate from the approved tokenomics plan (50% community pool = 500,000,000 AIME), shared by verified points. Final allocation follows published snapshot rules and anti-fraud review.",
  };
}

export interface EligibilityCriterion {
  key: string;
  label: string;
  met: boolean;
  detail: string;
}

/** Eligibility checker criteria — same rules the airdrop API enforces. */
export function eligibilityCriteria(input: {
  accountActive: boolean;
  verifiedPoints: number;
  walletVerified: boolean;
  walletLinked: boolean;
}): { eligible: boolean; criteria: EligibilityCriterion[] } {
  const criteria: EligibilityCriterion[] = [
    {
      key: "account",
      label: "Active AIME account",
      met: input.accountActive,
      detail: input.accountActive ? "Account is active" : "Account is not active",
    },
    {
      key: "points",
      label: "Verified points earned",
      met: input.verifiedPoints > 0,
      detail:
        input.verifiedPoints > 0
          ? `${input.verifiedPoints.toLocaleString()} verified points`
          : "Earn points from tasks, games, Tap & Earn, ads or referrals",
    },
    {
      key: "wallet",
      label: "Solana wallet linked & verified",
      met: input.walletVerified,
      detail: input.walletVerified
        ? "Wallet ownership verified"
        : input.walletLinked
          ? "Wallet linked — finish ownership verification"
          : "Link and verify a Solana wallet for payout",
    },
    {
      key: "fraud",
      label: "Anti-fraud review",
      met: input.accountActive,
      detail: "Genuine activity only; bots and duplicate accounts are excluded at snapshot",
    },
  ];
  return {
    eligible: input.accountActive && input.verifiedPoints > 0 && input.walletVerified,
    criteria,
  };
}

/** Exchange / aggregator application tracker defaults (honest: none applied). */
export const EXCHANGE_PLATFORMS = [
  { slug: "solscan", name: "Solscan", kind: "explorer", requirement: "Mint metadata readable (done); token info update optional" },
  { slug: "solana-explorer", name: "Solana Explorer", kind: "explorer", requirement: "Mint live on mainnet (done)" },
  { slug: "dexscreener", name: "DEX Screener", kind: "dex_aggregator", requirement: "Needs a live DEX pool with liquidity" },
  { slug: "geckoterminal", name: "GeckoTerminal", kind: "dex_aggregator", requirement: "Needs a live DEX pool with liquidity" },
  { slug: "birdeye", name: "Birdeye", kind: "dex_aggregator", requirement: "Needs a live DEX pool; listing tier optional" },
  { slug: "jupiter", name: "Jupiter", kind: "dex_aggregator", requirement: "Routable liquidity pool; strict-list review later" },
  { slug: "raydium", name: "Raydium", kind: "dex", requirement: "CPMM pool creation ~0.19 SOL + liquidity deposit (owner approval + funding)" },
  { slug: "meteora", name: "Meteora", kind: "dex", requirement: "Pool creation + liquidity deposit (owner approval + funding)" },
  { slug: "orca", name: "Orca", kind: "dex", requirement: "Whirlpool creation + liquidity deposit (owner approval + funding)" },
  { slug: "coinmarketcap", name: "CoinMarketCap", kind: "listing", requirement: "Trading venue, volume, website, socials; application review" },
  { slug: "coingecko", name: "CoinGecko", kind: "listing", requirement: "Trading venue + volume; application review" },
  { slug: "gate", name: "Gate", kind: "cex", requirement: "Listing review, liquidity/volume, legal/KYC — far future" },
  { slug: "mexc", name: "MEXC", kind: "cex", requirement: "Listing review and fees — far future, owner approval" },
  { slug: "bitget", name: "Bitget", kind: "cex", requirement: "Listing review, traction — far future" },
  { slug: "kucoin", name: "KuCoin", kind: "cex", requirement: "Listing review, traction — far future" },
  { slug: "bybit", name: "Bybit", kind: "cex", requirement: "Listing review, major traction — far future" },
  { slug: "okx", name: "OKX", kind: "cex", requirement: "Listing review, major traction — far future" },
  { slug: "binance", name: "Binance", kind: "cex", requirement: "Listing review, major traction — far future" },
] as const;

export const EXCHANGE_STATUSES = [
  "not_started", "researching", "ready_to_apply", "applied",
  "in_review", "listed", "rejected", "blocked",
] as const;
export type ExchangeStatus = (typeof EXCHANGE_STATUSES)[number];

export interface LaunchChecklistItem {
  key: string;
  label: string;
  done: boolean;
  detail: string;
}

/** Launch readiness from real signals only — no invented progress. */
export function launchChecklist(s: {
  tokenDeployed: boolean;
  users: number;
  settledRevenueMinor: number;
  reserveMinor: number;
  seasonActive: boolean;
  snapshotTaken: boolean;
  liquidityLive: boolean;
  exchangesListed: number;
  treasurySol: number | null;
}): LaunchChecklistItem[] {
  return [
    { key: "token", label: "AIME token created on Solana Mainnet", done: s.tokenDeployed, detail: s.tokenDeployed ? "Mint live, Token-2022 metadata-only" : "Not deployed" },
    { key: "users", label: "Genuine users earning points", done: s.users > 0, detail: `${s.users.toLocaleString()} registered users` },
    { key: "revenue", label: "First settled ad/sponsor revenue", done: s.settledRevenueMinor > 0, detail: s.settledRevenueMinor > 0 ? "Settled revenue recorded" : "No settled revenue yet — rewards stay revenue-funded" },
    { key: "reserve", label: "Community reward reserve funded", done: s.reserveMinor > 0, detail: s.reserveMinor > 0 ? "Reserve has a balance" : "Reserve is empty until revenue settles" },
    { key: "season", label: "Airdrop season active with published rules", done: s.seasonActive, detail: s.seasonActive ? "Season active" : "Season not active yet" },
    { key: "snapshot", label: "Snapshot taken", done: s.snapshotTaken, detail: s.snapshotTaken ? "Snapshot exists" : "No snapshot yet — no date promised" },
    { key: "liquidity", label: "DEX liquidity pool live", done: s.liquidityLive, detail: s.liquidityLive ? "Pool live" : "No liquidity — AIME is not tradable yet; needs funding + owner approval" },
    { key: "listing", label: "Exchange/aggregator listing live", done: s.exchangesListed > 0, detail: s.exchangesListed > 0 ? `${s.exchangesListed} listed` : "None listed yet" },
    { key: "treasury", label: "Treasury SOL for distribution fees", done: (s.treasurySol ?? 0) > 0, detail: s.treasurySol === null ? "Balance unavailable from RPC" : `${s.treasurySol} SOL in owner wallet` },
  ];
}
