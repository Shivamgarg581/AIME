import { NextRequest, NextResponse } from "next/server";
import { AD_PROVIDERS, AD_REWARD_POINTS, type AdProviderId } from "@/lib/ads/providers";
import { parseMonetagCallback, decideMonetagCallback } from "@/lib/ads/monetag";
import { adPostbackSchema } from "@/lib/validation";
import { requireDb } from "@/lib/supabase-server";
import { jsonError, handleError } from "@/lib/auth";
import { env } from "@/lib/env";

/** Diagnostics only; never affects credit decisions. */
async function logAttempt(resultCode: string, userPrefix?: string, provider = "monetag", extra: Record<string, unknown> = {}) {
  try {
    const db = requireDb();
    await db.from("postback_attempts").insert({
      provider, event_type: "reward", reward_event_type: null,
      zone_id: env.monetagZoneId || null,
      ymid_prefix: userPrefix ? userPrefix.slice(0, 6) : null,
      result_code: resultCode, ...extra,
    });
  } catch { /* diagnostics only */ }
}

/**
 * Monetag server postback: credits 15 PTS ONLY on a valued event with
 * our secret and ymid=<userUuid>.<intentId> matching that user's pending
 * intent, atomically consumed. Non-valued / replay / bad secret credit 0.
 */
async function handleMonetagCallback(req: NextRequest) {
  const cb = parseMonetagCallback(req.nextUrl.searchParams);
  // Env-only postback secret; no hardcoded fallback secret in source.
  const decision = decideMonetagCallback(cb, { expectedSecret: env.monetagPostbackSecret, zoneId: env.monetagZoneId });
  const log = (code: string) => logAttempt(code, cb.userUuid || undefined, "monetag", { reward_event_type: cb.rewardEventType || null });
  if (decision.action === "reject") {
    await log(decision.reason);
    return jsonError(decision.reason === "not_configured" ? 503 : 401, decision.reason,
      decision.reason === "not_configured" ? "Monetag callback is not configured yet." : "Callback secret verification failed");
  }
  if (decision.action === "ignore") {
    await log(decision.reason);
    return NextResponse.json({ ok: true, ignored: decision.reason });
  }
  const db = requireDb();
  const { data: providerRow } = await db.from("ad_providers").select("id,is_active").eq("slug", "monetag").maybeSingle();
  if (!providerRow?.is_active) { await log("provider_not_active"); return jsonError(503, "provider_not_active", "Monetag is not active"); }
  const { data: placement } = await db.from("ad_placements").select("id")
    .eq("provider_id", providerRow.id).eq("format", "rewarded").eq("is_active", true).limit(1).maybeSingle();
  if (!placement) { await log("placement_not_active"); return jsonError(503, "placement_not_active", "Rewarded placement is not active"); }

  // Intent must belong to the ymid user and still be pending/unexpired;
  // consume atomically so replayed postbacks credit nothing.
  const { data: consumed, error: consumeError } = await db.from("ad_intents")
    .update({ status: "consumed", consumed_at: new Date().toISOString() })
    .eq("id", decision.intentId).eq("user_id", decision.userUuid).eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .select("id,placement_key,format").maybeSingle();
  if (consumeError) { await log("consume_error"); throw consumeError; }
  if (!consumed) { await log("no_pending_intent"); return NextResponse.json({ ok: true, ignored: "no_pending_intent" }); }

  const { data, error } = await db.rpc("record_ad_event", {
    p_provider_id: providerRow.id, p_placement_id: placement.id, p_user_id: decision.userUuid,
    p_provider_event_id: `monetag:${decision.intentId}`, p_event_type: "rewarded",
    p_metadata: { source: "monetag", placementKey: consumed.placement_key, format: consumed.format, zoneId: env.monetagZoneId },
  });
  if (error) { await log(`rpc_error:${error.code ?? "unknown"}`); throw error; }
  const event = data as { points_awarded?: number; metadata?: Record<string, unknown>; ledger_entry_id?: string | null } | null;
  const points = Number(event?.points_awarded ?? 0);
  const flags = event?.metadata ?? {};
  await log(points > 0 && event?.ledger_entry_id ? "credited"
    : flags.cooldown_applied ? "no_credit:cooldown"
    : flags.daily_cap_applied ? "no_credit:daily_cap" : "no_credit:zero_points");
  return NextResponse.json({ ok: true, credited: points > 0, pointsAwarded: points });
}

export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  try {
    if (params.provider === "monetag") return await handleMonetagCallback(req);
    if (!env.devMockAds) return jsonError(404, "not_found", "Not available");
    return NextResponse.json({ ok: true, devMock: true, provider: params.provider, note: "Development only. Does not credit points." });
  } catch (e) { return handleError(e); }
}

/** Generic HMAC-signed providers (direct sponsor / offerwall). */
export async function POST(req: NextRequest, { params }: { params: { provider: string } }) {
  try {
    const provider = AD_PROVIDERS[params.provider as AdProviderId];
    if (!provider || provider.id === "monetag") return jsonError(404, "unknown_provider", "Unknown ad provider");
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
