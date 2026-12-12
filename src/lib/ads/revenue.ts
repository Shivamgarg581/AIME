/**
 * Monetag revenue tracking helpers.
 *
 * Every valued Monetag postback carries `estimated_price` (USD). The exact
 * estimate is always stored in ad_events.metadata.estimatedPriceUsd.
 * revenue_transactions.amount_minor is integer USD cents with a >0 check,
 * so only estimates of at least 1 cent also get a pending
 * revenue_transactions row (idempotent via provider_reference); sub-cent
 * estimates are aggregated from ad_events metadata for funding progress.
 * Estimated/pending revenue is NOT settled money and never counts toward
 * the community reserve until the admin records settlement.
 */

/** USD cents for a revenue_transactions row; 0 when sub-cent/invalid. */
export function estimatedRevenueMinor(estimatedPriceUsd: number): number {
  if (!Number.isFinite(estimatedPriceUsd) || estimatedPriceUsd <= 0) return 0;
  return Math.round(estimatedPriceUsd * 100);
}

export function shouldRecordPendingRevenue(estimatedPriceUsd: number): boolean {
  return estimatedRevenueMinor(estimatedPriceUsd) >= 1;
}

/** Sum exact estimated USD from ad_events metadata rows. */
export function sumEstimatedUsd(
  rows: Array<{ metadata?: Record<string, unknown> | null }>,
): number {
  let total = 0;
  for (const row of rows) {
    const v = Number(row.metadata?.estimatedPriceUsd ?? 0);
    if (Number.isFinite(v) && v > 0) total += v;
  }
  return total;
}

export interface FundingProgress {
  /** Exact sum of Monetag estimated_price (USD), not yet settled. */
  estimatedPendingUsd: number;
  /** Settled revenue_transactions total (USD cents -> USD). */
  settledUsd: number;
  /** Monetag minimum payout threshold (USD). */
  monetagPayoutThresholdUsd: number;
  /** Deployment funding target in SOL (manual FX conversion required). */
  targetSol: number;
  /** Estimated pending as % of the $5 payout threshold (capped display). */
  payoutProgressPercent: number;
}

export function fundingProgress(args: {
  estimatedPendingUsd: number;
  settledUsd: number;
  targetSol?: number;
}): FundingProgress {
  const threshold = 5;
  return {
    estimatedPendingUsd: args.estimatedPendingUsd,
    settledUsd: args.settledUsd,
    monetagPayoutThresholdUsd: threshold,
    targetSol: args.targetSol ?? 0.005,
    payoutProgressPercent:
      threshold > 0
        ? Math.min(100, (args.estimatedPendingUsd / threshold) * 100)
        : 0,
  };
}
