/**
 * Telegram Mini App `initData` validation.
 *
 * Server-side only: this module needs the bot token and Node's crypto.
 * Never import it into client components and never expose the bot token.
 *
 * Algorithm (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
 *   secretKey       = HMAC_SHA256(key = "WebAppData", message = botToken)
 *   dataCheckString = all initData fields except `hash`, sorted by key,
 *                     rendered as `key=value` lines joined with "\n"
 *   expectedHash    = hex(HMAC_SHA256(key = secretKey, message = dataCheckString))
 * The received `hash` must equal `expectedHash` (compared timing-safely).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export type ValidateInitDataResult =
  | {
      ok: true;
      user: TelegramUser;
      startParam?: string;
      authDate: number;
    }
  | { ok: false; reason: string };

export interface ValidateInitDataOptions {
  /**
   * Maximum accepted age of `auth_date`, in seconds. Defaults to 24 hours.
   * Pass `Number.POSITIVE_INFINITY` to disable the freshness check
   * (not recommended outside tests).
   */
  maxAgeSeconds?: number;
  /** Current time in Unix seconds. Defaults to `Date.now() / 1000`. */
  nowSeconds?: number;
}

const DEFAULT_MAX_AGE_SECONDS = 24 * 60 * 60;
/** How far `auth_date` may be in the future before we reject it (clock skew). */
const MAX_FUTURE_SKEW_SECONDS = 300;

/**
 * Validate raw Telegram Mini App initData against the bot token.
 * Returns a discriminated result instead of throwing for bad input, so
 * callers can map `{ ok: false }` straight to a 401 response.
 */
export function validateInitData(
  initData: string,
  botToken: string,
  opts?: ValidateInitDataOptions,
): ValidateInitDataResult {
  if (typeof initData !== "string" || initData.length === 0) {
    return { ok: false, reason: "initData is empty" };
  }
  if (typeof botToken !== "string" || botToken.length === 0) {
    return { ok: false, reason: "bot token is not configured" };
  }

  const params = new URLSearchParams(initData);

  // Reject duplicated keys: URLSearchParams would silently keep all of them,
  // which makes the data-check-string ambiguous.
  const seen = new Set<string>();
  for (const key of params.keys()) {
    if (seen.has(key)) {
      return { ok: false, reason: `duplicate initData field: ${key}` };
    }
    seen.add(key);
  }

  const receivedHash = params.get("hash");
  if (!receivedHash) {
    return { ok: false, reason: "initData is missing the hash field" };
  }
  if (!/^[0-9a-fA-F]{64}$/.test(receivedHash)) {
    return { ok: false, reason: "initData hash is malformed" };
  }

  const pairs: Array<[string, string]> = [];
  for (const [key, value] of params.entries()) {
    if (key !== "hash" && key !== "signature") pairs.push([key, value]);
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expectedHash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHash, "hex");
  const receivedBuf = Buffer.from(receivedHash.toLowerCase(), "hex");
  if (
    expectedBuf.length !== receivedBuf.length ||
    !timingSafeEqual(expectedBuf, receivedBuf)
  ) {
    return { ok: false, reason: "initData hash does not match" };
  }

  // Hash is valid from here on; now check freshness and payload shape.
  const authDateRaw = params.get("auth_date");
  const authDate = authDateRaw === null ? NaN : Number(authDateRaw);
  if (!Number.isSafeInteger(authDate) || authDate <= 0) {
    return { ok: false, reason: "initData auth_date is missing or invalid" };
  }

  const nowSeconds = opts?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const maxAgeSeconds = opts?.maxAgeSeconds ?? DEFAULT_MAX_AGE_SECONDS;
  if (authDate > nowSeconds + MAX_FUTURE_SKEW_SECONDS) {
    return { ok: false, reason: "initData auth_date is in the future" };
  }
  if (Number.isFinite(maxAgeSeconds) && nowSeconds - authDate > maxAgeSeconds) {
    return { ok: false, reason: "initData has expired" };
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    return { ok: false, reason: "initData is missing the user field" };
  }
  let parsedUser: unknown;
  try {
    parsedUser = JSON.parse(userRaw);
  } catch {
    return { ok: false, reason: "initData user field is not valid JSON" };
  }
  if (typeof parsedUser !== "object" || parsedUser === null) {
    return { ok: false, reason: "initData user field is not an object" };
  }
  const raw = parsedUser as Record<string, unknown>;
  if (typeof raw.id !== "number" || !Number.isSafeInteger(raw.id) || raw.id <= 0) {
    return { ok: false, reason: "initData user id is missing or invalid" };
  }

  const user: TelegramUser = { id: raw.id };
  if (typeof raw.first_name === "string") user.first_name = raw.first_name;
  if (typeof raw.last_name === "string") user.last_name = raw.last_name;
  if (typeof raw.username === "string") user.username = raw.username;
  if (typeof raw.language_code === "string") user.language_code = raw.language_code;

  const startParam = params.get("start_param") ?? undefined;
  return { ok: true, user, startParam, authDate };
}

const REFERRAL_PREFIX = "ref_";
/** Telegram limits startapp parameters to 64 characters. */
const MAX_START_PARAM_LENGTH = 64;
const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Build the `start_param` value that carries a referral code. */
export function referralStartParam(code: string): string {
  if (!REFERRAL_CODE_PATTERN.test(code)) {
    throw new Error(
      "referral code may only contain letters, digits, underscores and hyphens",
    );
  }
  const param = `${REFERRAL_PREFIX}${code}`;
  if (param.length > MAX_START_PARAM_LENGTH) {
    throw new Error("referral start parameter exceeds Telegram's 64 character limit");
  }
  return param;
}

/** Extract the referral code from a `start_param`, or null if there is none. */
export function parseReferralStartParam(
  param: string | null | undefined,
): string | null {
  if (!param || !param.startsWith(REFERRAL_PREFIX)) return null;
  const code = param.slice(REFERRAL_PREFIX.length);
  if (!REFERRAL_CODE_PATTERN.test(code)) return null;
  return code;
}

/**
 * Build a direct Mini App link: https://t.me/<bot>/<app>?startapp=<param>
 */
export function buildMiniAppLink(
  botUsername: string,
  appShortName: string,
  startParam?: string,
): string {
  const bot = botUsername.replace(/^@/, "");
  if (!/^[A-Za-z0-9_]+$/.test(bot)) {
    throw new Error("bot username may only contain letters, digits and underscores");
  }
  if (!/^[A-Za-z0-9_]+$/.test(appShortName)) {
    throw new Error("app short name may only contain letters, digits and underscores");
  }
  const base = `https://t.me/${bot}/${appShortName}`;
  if (startParam === undefined || startParam === "") return base;
  if (startParam.length > MAX_START_PARAM_LENGTH) {
    throw new Error("start parameter exceeds Telegram's 64 character limit");
  }
  return `${base}?startapp=${encodeURIComponent(startParam)}`;
}
