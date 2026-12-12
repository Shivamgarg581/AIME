/**
 * Shared zod schemas for API inputs. Use these on the server for every
 * request body; client-side use is optional and never a substitute.
 */
import { z } from "zod";
import { GAME_CATALOG } from "./games";
import { isValidSolanaAddress } from "./solana";

/**
 * Solana wallet address: base58, 32-44 chars, decoding to exactly 32 bytes.
 * The regex gives a friendly error; the refine does the real check.
 */
export const walletAddressSchema = z
  .string()
  .trim()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "must be a base58 Solana address")
  .refine(isValidSolanaAddress, "must decode to a 32-byte Solana public key");

export type WalletAddress = z.infer<typeof walletAddressSchema>;

export const taskCreateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.enum([
    "social",
    "video",
    "survey",
    "app",
    "community",
    "education",
    "other",
  ]),
  pointsReward: z.number().int().min(1).max(10000),
  url: z.string().url().max(2048).optional(),
  verificationType: z.enum(["manual", "code", "api", "none"]).default("manual"),
  /** Verification code the user must submit, when verificationType is "code". */
  verificationCode: z.string().trim().min(3).max(64).optional(),
  dailyLimitPerUser: z.number().int().min(1).max(100).default(1),
  totalCompletionsCap: z.number().int().min(1).max(1000000).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  isActive: z.boolean().default(true),
});

export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(1).max(5000),
  audience: z.enum(["all", "new-users", "active-users", "admins"]).default("all"),
  pinned: z.boolean().default(false),
  expiresAt: z.string().datetime().optional(),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;

/** Redeem / promo codes, normalised to upper case. */
export const redeemCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{3,31}$/, "code must be 4-32 letters, digits or hyphens"),
});

export type RedeemCodeInput = z.infer<typeof redeemCodeSchema>;

/**
 * Ad-network server-to-server postback. The signature must still be verified
 * against the provider's secret by the route handler — schema validation
 * alone does not authenticate a postback.
 */
export const adPostbackSchema = z.object({
  provider: z.string().trim().min(1).max(64),
  transactionId: z.string().trim().min(1).max(128),
  userId: z.string().trim().min(1).max(128),
  points: z.number().int().min(0).max(100000),
  status: z.enum(["completed", "pending", "rejected", "reversed"]),
  /** Revenue reported by the provider, in minor units, when available. */
  revenueMinor: z.number().int().min(0).optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  signature: z.string().trim().min(1).max(512).optional(),
  occurredAt: z.string().datetime().optional(),
});

export type AdPostbackInput = z.infer<typeof adPostbackSchema>;

const gameIds = GAME_CATALOG.map((game) => game.id) as [string, ...string[]];

export const gameScoreSubmitSchema = z.object({
  gameId: z.enum(gameIds),
  score: z.number().int().min(0).max(1000000),
  durationMs: z.number().int().min(1).max(60 * 60 * 1000),
  /** Client-generated session id, used for idempotent submission. */
  sessionId: z.string().uuid().optional(),
});

export type GameScoreSubmitInput = z.infer<typeof gameScoreSubmitSchema>;

export const checkinSchema = z.object({
  /** Local calendar date of the check-in, YYYY-MM-DD. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
    .refine((value) => {
      const parsed = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === value
      );
    }, "date must be a real calendar date"),
  timezone: z.string().trim().min(1).max(64).optional(),
});

export type CheckinInput = z.infer<typeof checkinSchema>;
