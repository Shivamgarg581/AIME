/**
 * Money allocation in integer minor units (paise, cents, ...).
 *
 * Revenue is split between four buckets by basis points (bps, 10000 = 100%).
 * Allocation uses the largest-remainder method so the parts always sum
 * EXACTLY to the input amount — no minor unit is created or lost to rounding.
 */

export interface AllocationBps {
  community: number;
  business: number;
  operations: number;
  security: number;
}

export interface Allocation {
  community: number;
  business: number;
  operations: number;
  security: number;
}

/**
 * Default revenue split: 50% community reserve, 25% business,
 * 15% operations, 10% security & compliance.
 */
export const DEFAULT_ALLOCATION_BPS: AllocationBps = {
  community: 5000,
  business: 2500,
  operations: 1500,
  security: 1000,
};

const BUCKETS = ["community", "business", "operations", "security"] as const;
type Bucket = (typeof BUCKETS)[number];

function assertSafeNonNegativeInteger(value: number, name: string): void {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer, got ${value}`);
  }
}

/**
 * Split `amountMinor` according to `bps`.
 *
 * @throws RangeError if the amount or any bps value is not a non-negative
 *   safe integer, or if the bps values do not sum to exactly 10000.
 */
export function allocateRevenue(amountMinor: number, bps: AllocationBps): Allocation {
  assertSafeNonNegativeInteger(amountMinor, "amountMinor");
  let bpsTotal = 0;
  for (const bucket of BUCKETS) {
    assertSafeNonNegativeInteger(bps[bucket], `bps.${bucket}`);
    bpsTotal += bps[bucket];
  }
  if (bpsTotal !== 10000) {
    throw new RangeError(`allocation bps must sum to 10000, got ${bpsTotal}`);
  }

  // BigInt arithmetic: amountMinor * 10000 can exceed Number.MAX_SAFE_INTEGER.
  const amount = BigInt(amountMinor);
  const floors = new Map<Bucket, bigint>();
  const remainders: Array<{ bucket: Bucket; remainder: bigint; order: number }> = [];
  let allocated = 0n;

  BUCKETS.forEach((bucket, order) => {
    const numerator = amount * BigInt(bps[bucket]);
    const floor = numerator / 10000n;
    floors.set(bucket, floor);
    allocated += floor;
    remainders.push({ bucket, remainder: numerator % 10000n, order });
  });

  // Hand out the leftover minor units, largest remainder first.
  // Ties break by bucket order (community, business, operations, security)
  // so the result is deterministic.
  let leftover = amount - allocated;
  remainders.sort((a, b) =>
    a.remainder === b.remainder
      ? a.order - b.order
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  for (const { bucket } of remainders) {
    if (leftover <= 0n) break;
    floors.set(bucket, (floors.get(bucket) ?? 0n) + 1n);
    leftover -= 1n;
  }

  return {
    community: Number(floors.get("community") ?? 0n),
    business: Number(floors.get("business") ?? 0n),
    operations: Number(floors.get("operations") ?? 0n),
    security: Number(floors.get("security") ?? 0n),
  };
}

/**
 * Format integer minor units for display, e.g. formatMinor(12345, "INR")
 * gives "₹123.45". Respects the currency's fraction digits (JPY has none).
 */
export function formatMinor(amountMinor: number, currency: string = "INR"): string {
  if (typeof amountMinor !== "number" || !Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`amountMinor must be a safe integer, got ${amountMinor}`);
  }
  const formatter = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
  });
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amountMinor / 10 ** fractionDigits);
}
