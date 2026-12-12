import { NextRequest, NextResponse } from "next/server";
import { AD_PROVIDERS, AD_REWARD_POINTS, type AdProviderId } from "@/lib/ads/providers";
import { adPostbackSchema } from "@/lib/validation";
import { requireDb } from "@/lib/supabase-server";
import { jsonError, handleError } from "@/lib/auth";
import { env } from "@/lib/env";

/**
 * Server-to-server rewarded-ad postback. Credits ONLY after signature
 * verification; the record_ad_event RPC enforces unique provider event id,
 * placement cooldown and daily cap, and credits from the placement's
 * configured points (never a client-claimed amount). No simulated rewards
 * in production.
 */
export async function POST(req: NextRequest, { params }: { params: { provider: string } }) {
  try {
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
/** Dev-only mock status, hard-gated off in production. Never credits points. */
export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  if (!env.devMockAds) return jsonError(404, "not_found", "Not available");
  return NextResponse.json({ ok: true, devMock: true, provider: params.provider, note: "Development only. Disabled in production. Does not credit points." });
}
