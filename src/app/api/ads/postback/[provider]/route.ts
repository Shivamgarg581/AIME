import { NextRequest, NextResponse } from "next/server";
import { AD_PROVIDERS, AD_REWARD_POINTS, type AdProviderId } from "@/lib/ads/providers";
import { parseMonetagPostback, verifyMonetagSecret } from "@/lib/ads/monetag";
import { estimatedRevenueMinor, shouldRecordPendingRevenue } from "@/lib/ads/revenue";
import { adPostbackSchema } from "@/lib/validation";
import { requireDb } from "@/lib/supabase-server";
import { jsonError, handleError } from "@/lib/auth";
import { env } from "@/lib/env";

/**
 * Server-to-server rewarded-ad postback. Credits ONLY after verification;
 * the record_ad_event RPC enforces unique provider event id, placement
 * cooldown and daily cap, and credits from the placement's configured
 * points (never a client-claimed amount). No simulated rewards.
 *
 * Monetag (official scheme, docs.monetag.com/docs/postbacks): GET request
 * with macro values in the query string, authenticated by the secret token
 * embedded in the dashboard postback URL (Monetag does not HMAC-sign).
 * Only `reward_event_type=valued` events credit; impression/click/retries
 * share one ymid, used as provider_event_id so crediting is idempotent.
 * Other providers keep the HMAC-signed JSON POST scheme.
 */
/**
 * Best-effort diagnostic log (migration 0014): one row per postback
 * attempt so "no reward" is distinguishable — no rows means the provider
 * never called us; bad_secret/non_valued/credited pinpoint the stage.
 * Never stores the secret or full ymid. Logging failure must never break
 * the postback response (Monetag retries on non-200).
 */
async function logPostbackAttempt(fields: {
  provider: string; eventType?: string; rewardEventType?: string;
  zoneId?: string; ymid?: string; resultCode: string;
}) {
  try {
    const db = requireDb();
    await db.from("postback_attempts").insert({
      provider: fields.provider,
      event_type: fields.eventType || null,
      reward_event_type: fields.rewardEventType || null,
      zone_id: fields.zoneId || null,
      ymid_prefix: fields.ymid ? fields.ymid.slice(0, 13) : null,
      result_code: fields.resultCode,
    });
  } catch { /* diagnostics only */ }
}

async function handleMonetagPostback(req: NextRequest) {
  const provider = AD_PROVIDERS.monetag;
  const pb = parseMonetagPostback(req.nextUrl.searchParams);
  const log = (resultCode: string) => logPostbackAttempt({
    provider: "monetag", eventType: pb.eventType, rewardEventType: pb.rewardEventType,
    zoneId: pb.zoneId, ymid: pb.ymid, resultCode,
  });
  if (!provider.configured) { await log("credential_required"); return jsonError(503, "credential_required", "Monetag is not configured yet."); }
  if (!verifyMonetagSecret(pb.secret, env.monetagPostbackSecret)) {
    await log("bad_secret");
    return jsonError(401, "bad_secret", "Postback secret verification failed");
  }
  if (env.monetagZoneId && pb.zoneId && pb.zoneId !== env.monetagZoneId) {
    await log("zone_mismatch");
    return NextResponse.json({ ok: true, ignored: "zone_mismatch" });
  }
  // Acknowledge non-creditable events (non_valued, malformed ymid) with 200
  // so Monetag stops retrying; nothing is recorded, so a later valued event
  // with the same ymid can still credit.
  if (!pb.creditable || !pb.userId) {
    await log(pb.rewardEventType === "non_valued" ? "non_valued" : `ignored:${pb.rewardEventType || "malformed"}`);
    return NextResponse.json({ ok: true, ignored: pb.rewardEventType || "malformed" });
  }

  const db = requireDb();
  const { data: user, error: userError } = await db.from("users").select("id,telegram_id").eq("id", pb.userId).maybeSingle();
  if (userError) { await log("user_lookup_error"); throw userError; }
  if (!user) { await log("unknown_user"); return NextResponse.json({ ok: true, ignored: "unknown_user" }); }
  // When Monetag supplies the Telegram id, it must match the credited user.
  if (pb.telegramId && String(user.telegram_id) !== pb.telegramId) {
    await log("telegram_mismatch");
    return NextResponse.json({ ok: true, ignored: "telegram_mismatch" });
  }

  const { data: providerRow, error: providerError } = await db.from("ad_providers").select("id").eq("slug", "monetag").eq("is_active", true).maybeSingle();
  if (providerError) { await log("provider_lookup_error"); throw providerError; }
  if (!providerRow) { await log("provider_not_active"); return jsonError(503, "provider_not_active", "Provider row not active in database (admin must enable it)"); }
  const { data: placement, error: placementError } = await db.from("ad_placements").select("id").eq("provider_id", providerRow.id).eq("format", "rewarded").eq("is_active", true).limit(1).maybeSingle();
  if (placementError) { await log("placement_lookup_error"); throw placementError; }
  if (!placement) { await log("placement_not_active"); return jsonError(503, "placement_not_active", "Rewarded placement is not active"); }
  const { data, error } = await db.rpc("record_ad_event", {
    p_provider_id: providerRow.id, p_placement_id: placement?.id ?? null, p_user_id: pb.userId,
    p_provider_event_id: pb.ymid, p_event_type: "rewarded",
    p_metadata: {
      monetagEventType: pb.eventType, rewardEventType: pb.rewardEventType,
      zoneId: pb.zoneId, subZoneId: pb.subZoneId, requestVar: pb.requestVar,
      telegramId: pb.telegramId || null, estimatedPriceUsd: pb.estimatedPriceUsd,
    },
  });
  if (error) { await log(`rpc_error:${error.code ?? "unknown"}`); throw error; }
  const event = data as { points_awarded?: number; metadata?: Record<string, unknown>; ledger_entry_id?: string | null } | null;
  const pointsAwarded = Number(event?.points_awarded ?? 0);
  const flags = event?.metadata ?? {};
  const resultCode = pointsAwarded > 0 && event?.ledger_entry_id
    ? "credited"
    : flags.cooldown_applied ? "no_credit:cooldown"
    : flags.daily_cap_applied ? "no_credit:daily_cap"
    : flags.placement_inactive ? "no_credit:placement_inactive"
    : "no_credit:zero_points";
  await log(resultCode);
  // Revenue tracking: exact estimate already stored in ad_events metadata.
  // Estimates >= 1 cent also get an idempotent pending revenue_transactions
  // row (unique provider_reference); sub-cent estimates aggregate from
  // ad_events. Pending != settled: never counts toward reserves. A failure
  // here must not fail the postback (points already credited idempotently).
  let revenueRecorded = false;
  if (shouldRecordPendingRevenue(pb.estimatedPriceUsd)) {
    const { error: revError } = await db.from("revenue_transactions").insert({
      provider_id: providerRow.id,
      provider_reference: `monetag:${pb.ymid}`,
      amount_minor: estimatedRevenueMinor(pb.estimatedPriceUsd),
      currency: "USD",
      status: "pending",
      metadata: {
        source: "monetag", estimatedPriceUsd: pb.estimatedPriceUsd,
        zoneId: pb.zoneId, requestVar: pb.requestVar, estimated: true,
      },
    });
    revenueRecorded = !revError; // unique conflict = already recorded (retry)
  }
  return NextResponse.json({ ok: true, result: data, revenueRecorded });
}

export async function POST(req: NextRequest, { params }: { params: { provider: string } }) {
  try {
    if (params.provider === "monetag") return await handleMonetagPostback(req);
    const provider = AD_PROVIDERS[params.provider as AdProviderId];
    if (!provider) return jsonError(404, "unknown_provider", "Unknown ad provider");
    if (!provider.configured) return jsonError(503, "credential_required", `${provider.name} is not configured yet.`);
    const body = adPostbackSchema.parse(await req.json());
    if (body.status !== "completed") return NextResponse.json({ ok: true, ignored: body.status });
    if (!body.signature) return jsonError(401, "bad_signature", "Missing postback signature");
    const rewardPoints = Math.min(body.points || AD_REWARD_POINTS, AD_REWARD_POINTS);
    if (!provider.verifyPostback({ eventId: body.transactionId, userId: body.userId, rewardPoints, signature: body.signature }))
      return jsonError(401, "bad_signature", "Postback signature verification failed");
    const db = requireDb();
    const { data: providerRow } = await db.from("ad_providers").select("id").eq("slug", provider.id).eq("is_active", true).maybeSingle();
    if (!providerRow) return jsonError(503, "provider_not_active", "Provider row not active in database (admin must enable it)");
    const { data: placement } = await db.from("ad_placements").select("id").eq("provider_id", providerRow.id).eq("format", "rewarded").eq("is_active", true).limit(1).maybeSingle();
    const { data, error } = await db.rpc("record_ad_event", {
      p_provider_id: providerRow.id, p_placement_id: placement?.id ?? null, p_user_id: body.userId,
      p_provider_event_id: body.transactionId, p_event_type: "rewarded",
      p_metadata: { revenueMinor: body.revenueMinor ?? null, currency: body.currency ?? null },
    });
    if (error) throw error;
    return NextResponse.json({ ok: true, result: data });
  } catch (e) { return handleError(e); }
}

export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  // Monetag sends its postbacks as GET (see handleMonetagPostback).
  if (params.provider === "monetag") {
    try { return await handleMonetagPostback(req); } catch (e) { return handleError(e); }
  }
  /** Dev-only mock status, hard-gated off in production. Never credits points. */
  if (!env.devMockAds) return jsonError(404, "not_found", "Not available");
  return NextResponse.json({ ok: true, devMock: true, provider: params.provider, note: "Development only. Disabled in production. Does not credit points." });
}
