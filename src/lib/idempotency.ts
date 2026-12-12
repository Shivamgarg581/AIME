/**
 * Idempotency helpers.
 *
 * `IdempotencyStore` is an in-memory store for tests and local development:
 * it guarantees that a given key executes at most once per process, and
 * concurrent calls with the same key share the single in-flight execution.
 *
 * NOTE: in production (multiple server instances, restarts) idempotency must
 * be backed by durable storage — e.g. a unique constraint on the key in
 * Postgres/Supabase — not this in-memory map.
 */

export interface IdempotentResult<T> {
  result: T;
  /** True when this call reused an earlier/in-flight execution. */
  duplicate: boolean;
}

export interface IdempotencyStoreOptions {
  /** How long a completed key is remembered. Default: no expiry. */
  ttlMs?: number;
  /** Maximum remembered keys; oldest are evicted. Default: 10000. */
  maxEntries?: number;
}

interface Entry {
  promise: Promise<unknown>;
  createdAtMs: number;
}

export class IdempotencyStore {
  private readonly entries = new Map<string, Entry>();
  private readonly ttlMs: number | undefined;
  private readonly maxEntries: number;

  constructor(opts?: IdempotencyStoreOptions) {
    this.ttlMs = opts?.ttlMs;
    this.maxEntries = opts?.maxEntries ?? 10000;
    if (!Number.isSafeInteger(this.maxEntries) || this.maxEntries <= 0) {
      throw new RangeError("maxEntries must be a positive integer");
    }
    if (this.ttlMs !== undefined && (!Number.isFinite(this.ttlMs) || this.ttlMs <= 0)) {
      throw new RangeError("ttlMs must be a positive number");
    }
  }

  /**
   * Run `fn` at most once per key. Later and concurrent calls with the same
   * key receive the same result with `duplicate: true` and do not re-run `fn`.
   * If `fn` throws, the key is released so a genuine retry can run again;
   * concurrent waiters observe the same rejection.
   */
  async executeOnce<T>(
    key: string,
    fn: () => Promise<T> | T,
  ): Promise<IdempotentResult<T>> {
    if (!key) throw new Error("idempotency key must not be empty");
    this.evictExpired();

    const existing = this.entries.get(key);
    if (existing) {
      const result = (await existing.promise) as T;
      return { result, duplicate: true };
    }

    // Store the promise synchronously, before awaiting, so concurrent
    // same-key calls attach to this one execution instead of starting another.
    const promise: Promise<unknown> = (async () => fn())();
    const entry: Entry = { promise, createdAtMs: Date.now() };
    this.entries.set(key, entry);
    this.evictOverflow();

    try {
      const result = (await promise) as T;
      return { result, duplicate: false };
    } catch (error) {
      // Release the key on failure so the operation can be retried.
      if (this.entries.get(key) === entry) this.entries.delete(key);
      throw error;
    }
  }

  has(key: string): boolean {
    this.evictExpired();
    return this.entries.has(key);
  }

  get size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  private evictExpired(): void {
    if (this.ttlMs === undefined) return;
    const cutoff = Date.now() - this.ttlMs;
    for (const [key, entry] of this.entries) {
      if (entry.createdAtMs <= cutoff) this.entries.delete(key);
    }
  }

  private evictOverflow(): void {
    // Map preserves insertion order, so the first keys are the oldest.
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }
}

/**
 * Build a deterministic idempotency key from parts, e.g.
 * makeIdempotencyKey(["game-score", userId, sessionId]).
 * Length-prefixing each part prevents collisions between different splits
 * of the same characters (["ab", "c"] vs ["a", "bc"]).
 */
export function makeIdempotencyKey(
  parts: readonly (string | number)[],
): string {
  if (parts.length === 0) {
    throw new Error("idempotency key needs at least one part");
  }
  return parts
    .map((part) => {
      const text = String(part);
      if (text.length === 0) {
        throw new Error("idempotency key parts must not be empty");
      }
      return `${text.length}:${text}`;
    })
    .join("|");
}
