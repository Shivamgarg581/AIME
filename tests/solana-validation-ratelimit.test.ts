import { describe, expect, it } from "vitest";
import {
  buildOwnershipChallenge,
  decodeBase58,
  isValidSolanaAddress,
} from "../src/lib/solana";
import {
  TokenBucketRateLimiter,
  checkRateLimit,
  resetRateLimit,
} from "../src/lib/rate-limit";
import {
  adPostbackSchema,
  announcementSchema,
  checkinSchema,
  gameScoreSubmitSchema,
  redeemCodeSchema,
  taskCreateSchema,
  walletAddressSchema,
} from "../src/lib/validation";

// Solana System Program address (32 zero bytes) and a well-known 44-char mint.
const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("isValidSolanaAddress", () => {
  it("accepts real 32-byte base58 addresses", () => {
    expect(isValidSolanaAddress(SYSTEM_PROGRAM)).toBe(true);
    expect(isValidSolanaAddress(USDC_MINT)).toBe(true);
    expect(decodeBase58(SYSTEM_PROGRAM)).toHaveLength(32);
    expect(decodeBase58(USDC_MINT)).toHaveLength(32);
  });

  it("rejects invalid characters, wrong lengths and non-32-byte payloads", () => {
    expect(isValidSolanaAddress("")).toBe(false);
    expect(isValidSolanaAddress("short")).toBe(false);
    // '0', 'O', 'I' and 'l' are not in the base58 alphabet.
    expect(isValidSolanaAddress("0OIl1111111111111111111111111111")).toBe(false);
    expect(isValidSolanaAddress(USDC_MINT + "1")).toBe(false); // 45 chars
    expect(isValidSolanaAddress("z".repeat(44))).toBe(false); // decodes past 32 bytes
    expect(decodeBase58("0")).toBeNull();
  });

  it("builds an ownership challenge mentioning address, nonce and mainnet", () => {
    const message = buildOwnershipChallenge(USDC_MINT, "nonce-12345678");
    expect(message).toContain(USDC_MINT);
    expect(message).toContain("nonce-12345678");
    expect(message).toMatch(/mainnet-beta/i);
    expect(message).toMatch(/not a transaction/i);
    expect(() => buildOwnershipChallenge("not-an-address", "nonce-12345678")).toThrow();
    expect(() => buildOwnershipChallenge(USDC_MINT, "short")).toThrow();
  });
});

describe("validation schemas", () => {
  it("walletAddressSchema accepts valid and rejects invalid addresses", () => {
    expect(walletAddressSchema.safeParse(USDC_MINT).success).toBe(true);
    expect(walletAddressSchema.safeParse(SYSTEM_PROGRAM).success).toBe(true);
    expect(walletAddressSchema.safeParse("not a wallet").success).toBe(false);
    expect(walletAddressSchema.safeParse("z".repeat(44)).success).toBe(false);
  });

  it("taskCreateSchema applies defaults and rejects bad input", () => {
    const ok = taskCreateSchema.safeParse({
      title: "Follow our channel",
      description: "Join the official AIME Telegram channel.",
      category: "social",
      pointsReward: 50,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.verificationType).toBe("manual");
      expect(ok.data.dailyLimitPerUser).toBe(1);
    }
    expect(
      taskCreateSchema.safeParse({
        title: "x",
        description: "too short title and negative points",
        category: "social",
        pointsReward: -5,
      }).success,
    ).toBe(false);
  });

  it("announcementSchema, redeemCodeSchema, adPostbackSchema", () => {
    expect(
      announcementSchema.safeParse({ title: "Hello", body: "Welcome to AIME." }).success,
    ).toBe(true);
    const redeem = redeemCodeSchema.safeParse({ code: " aime-2026 " });
    expect(redeem.success).toBe(true);
    if (redeem.success) expect(redeem.data.code).toBe("AIME-2026");
    expect(redeemCodeSchema.safeParse({ code: "no!" }).success).toBe(false);

    expect(
      adPostbackSchema.safeParse({
        provider: "example-network",
        transactionId: "txn-1",
        userId: "user-1",
        points: 25,
        status: "completed",
      }).success,
    ).toBe(true);
    expect(
      adPostbackSchema.safeParse({
        provider: "example-network",
        transactionId: "txn-1",
        userId: "user-1",
        points: -1,
        status: "completed",
      }).success,
    ).toBe(false);
  });

  it("gameScoreSubmitSchema only accepts catalog games", () => {
    expect(
      gameScoreSubmitSchema.safeParse({
        gameId: "memory-match",
        score: 500,
        durationMs: 20000,
      }).success,
    ).toBe(true);
    expect(
      gameScoreSubmitSchema.safeParse({
        gameId: "fake-game",
        score: 500,
        durationMs: 20000,
      }).success,
    ).toBe(false);
  });

  it("checkinSchema requires a real YYYY-MM-DD date", () => {
    expect(checkinSchema.safeParse({ date: "2026-12-12" }).success).toBe(true);
    expect(checkinSchema.safeParse({ date: "2026-02-30" }).success).toBe(false);
    expect(checkinSchema.safeParse({ date: "12/12/2026" }).success).toBe(false);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit, then blocks with a retry delay", () => {
    let now = 1_000_000;
    const limiter = new TokenBucketRateLimiter({
      limit: 3,
      windowMs: 60_000,
      now: () => now,
    });
    expect(limiter.check("user-1").allowed).toBe(true);
    expect(limiter.check("user-1").allowed).toBe(true);
    const third = limiter.check("user-1");
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);
    const blocked = limiter.check("user-1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    // A different key has its own bucket.
    expect(limiter.check("user-2").allowed).toBe(true);

    // After the window passes, tokens have refilled.
    now += 60_000;
    expect(limiter.check("user-1").allowed).toBe(true);
  });

  it("checkRateLimit uses shared state and can be reset", () => {
    resetRateLimit();
    expect(checkRateLimit("shared-key", 1, 60_000).allowed).toBe(true);
    expect(checkRateLimit("shared-key", 1, 60_000).allowed).toBe(false);
    resetRateLimit("shared-key");
    expect(checkRateLimit("shared-key", 1, 60_000).allowed).toBe(true);
    resetRateLimit();
  });
});
