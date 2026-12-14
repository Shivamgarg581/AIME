import crypto from "node:crypto";

/**
 * Monetag Telegram Mini App rewarded ads — official scheme
 * (https://docs.monetag.com/docs/postbacks/ and .../postbacks/macroses/).
 *
 * - SDK: <script src="//libtl.com/sdk.js" data-zone="<zone>"
 *   data-sdk="show_<zone>"> in <head>; call show_<zone>({ ymid, requestVar }).
 *   Preload with show_<zone>({ type: "preload", ymid, requestVar }) using the
 *   SAME ymid as the show call.
 * - ymid must be unique per ad show and contain only letters, digits, `-`,
 *   `_`, `.` (Monetag inserts it into the postback URL unencoded). We encode
 *   `<userUuid>.<eventUuid>` so the postback can be attributed server-side.
 * - Postback: Monetag sends a GET to the URL configured in its dashboard with
 *   macros replaced: {ymid} {event_type} {reward_event_type} {zone_id}
 *   {sub_zone_id} {request_var} {telegram_id} {estimated_price}.
 *   reward_event_type is `valued` (paid) or `non_valued` (unpaid); only
 *   `valued` events may be rewarded. Impression + click of one show and
 *   retries repeat the same ymid — grant one reward per ymid (the
 *   record_ad_event RPC enforces this via unique provider_event_id).
 * - Monetag does NOT HMAC-sign postbacks. Per its docs, authentication is a
 *   secret parameter embedded in the postback URL (stored only in Monetag's
 *   dashboard, never sent to the app); requests without it are rejected.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Build the per-show ymid: `<userUuid>.<eventUuid>` (Monetag-safe chars). */
export function buildMonetagYmid(userId: string, eventId: string): string {
  return `${userId}.${eventId}`;
}

/** Parse a ymid back into user/event ids; null when malformed. */
export function parseMonetagYmid(ymid: string): { userId: string; eventId: string } | null {
  const parts = (ymid ?? "").split(".");
  if (parts.length !== 2) return null;
  const [userId, eventId] = parts;
  if (!UUID_RE.test(userId) || !UUID_RE.test(eventId)) return null;
  return { userId, eventId };
}

/** Constant-time check of the secret token from the postback URL. */
export function verifyMonetagSecret(provided: string | null | undefined, expected: string): boolean {
  const p = (provided ?? "").trim();
  const e = (expected ?? "").trim();
  if (!p || !e) return false;
  const a = Buffer.from(p);
  const b = Buffer.from(e);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface MonetagPostback {
  secret: string;
  ymid: string;
  userId: string | null;
  eventId: string | null;
  eventType: string;
  rewardEventType: string;
  zoneId: string;
  subZoneId: string;
  requestVar: string;
  telegramId: string;
  /** Estimated USD earnings for this event (0 for non_valued). */
  estimatedPriceUsd: number;
  /** True only for paid events that may credit points. */
  creditable: boolean;
}

/** Parse Monetag postback query params (macro values already substituted). */
export function parseMonetagPostback(params: URLSearchParams): MonetagPostback {
  const ymid = params.get("ymid") ?? "";
  const parsed = parseMonetagYmid(ymid);
  const rewardEventType = params.get("reward_event_type") ?? "";
  const eventType = params.get("event_type") ?? "";
  const price = Number(params.get("estimated_price") ?? "0");
  return {
    secret: params.get("secret") ?? "",
    ymid,
    userId: parsed?.userId ?? null,
    eventId: parsed?.eventId ?? null,
    eventType,
    rewardEventType,
    zoneId: params.get("zone_id") ?? "",
    subZoneId: params.get("sub_zone_id") ?? "",
    requestVar: params.get("request_var") ?? "",
    telegramId: params.get("telegram_id") ?? "",
    estimatedPriceUsd: Number.isFinite(price) && price > 0 ? price : 0,
    // Credit only paid events. Impression or click may arrive first; both
    // carry the same ymid and the RPC credits at most once per ymid.
    // In-App Interstitial is non-rewarded (revenue only): its postbacks
    // (request_var carries the inApp marker, no ymid sent by our client)
    // must never credit points.
    // Tolerate a missing event_type macro in the dashboard URL: docs say
    // grant once per ymid when valued; a present-but-unknown type still blocks.
    creditable: rewardEventType === "valued" && (eventType === "impression" || eventType === "click" || eventType === "") && parsed !== null
      && !/in_?app/i.test(params.get("request_var") ?? ""),
  };
}

export type MonetagPostbackDecision =
  | { action: "reject"; reason: "bad_secret"; points: 0 }
  | { action: "ignore"; reason: string; points: 0 }
  | { action: "credit"; reason: "valued"; points: 15 };

/**
 * Single decision point for the reward pipeline, used by the postback route
 * and integration tests: bad secret rejects, zone mismatch / non-valued /
 * malformed / in-app ignore with 0, genuine valued credits exactly 15 PTS
 * (placement points are enforced again by record_ad_event in DB).
 * Duplicate ymids are deduped by the RPC unique provider_event_id.
 */
export function decideMonetagPostback(
  pb: MonetagPostback,
  opts: { expectedSecret: string; expectedZoneId?: string },
): MonetagPostbackDecision {
  if (!verifyMonetagSecret(pb.secret, opts.expectedSecret)) return { action: "reject", reason: "bad_secret", points: 0 };
  if (opts.expectedZoneId && pb.zoneId && pb.zoneId !== opts.expectedZoneId) return { action: "ignore", reason: "zone_mismatch", points: 0 };
  if (!pb.creditable || !pb.userId) return { action: "ignore", reason: pb.rewardEventType === "non_valued" ? "non_valued" : (pb.rewardEventType || "malformed"), points: 0 };
  return { action: "credit", reason: "valued", points: 15 };
}
