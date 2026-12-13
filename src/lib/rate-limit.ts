/**
 * In-memory token-bucket rate limiter.
 *
 * NOTE: this is per-process/per-instance state. It is fine for tests, local
 * development and a single server instance, but production deployments with
 * multiple instances should use a shared store such as Redis/Upstash so the
 * limit holds across instances and survives restarts.
 */

export interface RateLimitResult {
  allowed: boolean;
  /** Whole tokens left after this check. */
  remaining: number;
  limit: number;
  /** Epoch ms when the bucket will be full again. */
  resetAtMs: number;
  /** Ms to wait before retrying (0 when allowed). */
  retryAfterMs: number;
}

interface Bucket {
  tokens: number;
  lastRefillMs: number;
  limit: number;
  windowMs: number;
}

function assertPositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive number, got ${value}`);
  }
}

function checkBucket(
  buckets: Map<string, Bucket>,
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number,
  cost: number,
): RateLimitResult {
  assertPositive(limit, "limit");
  assertPositive(windowMs, "windowMs");
  assertPositive(cost, "cost");

  if (buckets.size > 10000 && !buckets.has(key)) { const oldest = buckets.keys().next().value; if (oldest) buckets.delete(oldest); }
  let bucket = buckets.get(key);
  // If the caller changed the limit/window for this key, start fresh rather
  // than mixing two configurations in one bucket.
  if (!bucket || bucket.limit !== limit || bucket.windowMs !== windowMs) {
    bucket = { tokens: limit, lastRefillMs: nowMs, limit, windowMs };
    buckets.set(key, bucket);
  }

  const refillPerMs = limit / windowMs;
  const elapsedMs = Math.max(0, nowMs - bucket.lastRefillMs);
  bucket.tokens = Math.min(limit, bucket.tokens + elapsedMs * refillPerMs);
  bucket.lastRefillMs = nowMs;

  const resetAtMs = nowMs + Math.ceil((limit - bucket.tokens) / refillPerMs);

  if (bucket.tokens >= cost) {
    bucket.tokens -= cost;
    return {
      allowed: true,
      remaining: Math.floor(bucket.tokens),
      limit,
      resetAtMs: nowMs + Math.ceil((limit - bucket.tokens) / refillPerMs),
      retryAfterMs: 0,
    };
  }

  return {
    allowed: false,
    remaining: Math.floor(bucket.tokens),
    limit,
    resetAtMs,
    retryAfterMs: Math.ceil((cost - bucket.tokens) / refillPerMs),
  };
}

export interface TokenBucketRateLimiterOptions {
  /** Maximum burst size / requests allowed per window. */
  limit: number;
  /** Window over which `limit` tokens refill. */
  windowMs: number;
  /** Clock override for tests. Defaults to Date.now. */
  now?: () => number;
}

export class TokenBucketRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(opts: TokenBucketRateLimiterOptions) {
    assertPositive(opts.limit, "limit");
    assertPositive(opts.windowMs, "windowMs");
    this.limit = opts.limit;
    this.windowMs = opts.windowMs;
    this.now = opts.now ?? Date.now;
  }

  check(key: string, cost: number = 1): RateLimitResult {
    if (!key) throw new Error("rate limit key must not be empty");
    return checkBucket(this.buckets, key, this.limit, this.windowMs, this.now(), cost);
  }

  reset(key?: string): void {
    if (key === undefined) this.buckets.clear();
    else this.buckets.delete(key);
  }
}

// Shared limiter for the simple function API below.
const sharedBuckets = new Map<string, Bucket>();

/**
 * Convenience wrapper over a shared in-memory limiter:
 * allow at most `limit` requests per `windowMs` for `key`.
 * Prefer `TokenBucketRateLimiter` when you need isolation (e.g. in tests).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  if (!key) throw new Error("rate limit key must not be empty");
  return checkBucket(sharedBuckets, key, limit, windowMs, Date.now(), 1);
}

/** Clear shared rate-limit state (one key, or all). Mainly for tests. */
export function resetRateLimit(key?: string): void {
  if (key === undefined) sharedBuckets.clear();
  else sharedBuckets.delete(key);
}
