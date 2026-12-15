import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { DAILY_AD_OPPORTUNITIES } from "@/lib/ads/monetag";

export const dynamic = "force-dynamic";
const schema = z.object({
  placementKey: z.enum(DAILY_AD_OPPORTUNITIES.map((o) => o.key) as [string, ...string[]]),
  format: z.enum(["reward"]).default("reward"),
  provider: z.enum(["monetag"]).default("monetag"),
});

/**
 * Create a pending ad intent immediately before showing a Monetag ad
 * (sole provider). Its postback credits only by
 * consuming one pending intent, which prevents replay/duplicate credit.
 * Returns userId so the Monetag client can build ymid=<userUuid>.<intentId>.
 */
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`ad-intent:${s.userId}`, 10, 60_000).allowed)
      return jsonError(429, "rate_limited", "Too many ad attempts. Please wait a minute.");
    const body = schema.parse(await req.json());
    const db = requireDb();
    const { data: provider } = await db.from("ad_providers").select("id,is_active").eq("slug", body.provider).maybeSingle();
    if (!provider?.is_active) return jsonError(503, "ads_unavailable", "Ads are unavailable right now.");
    const { data: placement } = await db.from("ad_placements").select("id,daily_cap,cooldown_seconds")
      .eq("provider_id", provider.id).eq("format", "rewarded").eq("is_active", true).limit(1).maybeSingle();
    if (!placement) return jsonError(503, "ads_unavailable", "Ads are unavailable right now.");
    const start = new Date(); start.setUTCHours(0, 0, 0, 0);
    const { data: today } = await db.from("ad_events").select("created_at")
      .eq("user_id", s.userId).eq("event_type", "rewarded").gt("points_awarded", 0)
      .gte("created_at", start.toISOString()).order("created_at", { ascending: false });
    if (placement.daily_cap && (today?.length ?? 0) >= placement.daily_cap)
      return jsonError(429, "daily_cap", "Daily ad limit reached. New slots open tomorrow.");
    const last = today?.[0]?.created_at ? new Date(today[0].created_at).getTime() : 0;
    if (last && Date.now() - last < (placement.cooldown_seconds ?? 60) * 1000)
      return jsonError(429, "cooldown", "Please wait a few seconds before the next ad.");
    // Monetag retries postbacks up to ~38h: NEVER expire a pending intent
    // early or a late valued postback finds nothing to consume. Only cap
    // concurrent *recent* pendings so users are not blocked.
    const { data: pending } = await db.from("ad_intents").select("id")
      .eq("user_id", s.userId).eq("status", "pending")
      .gt("created_at", new Date(Date.now()-120000).toISOString());
    if ((pending?.length ?? 0) >= 3)
      return jsonError(429, "too_many_pending", "Please finish the current ad first.");
    const { data, error } = await db.from("ad_intents")
      .insert({ user_id: s.userId, placement_key: body.placementKey, format: body.format, expires_at: new Date(Date.now()+48*3600_000).toISOString() })
      .select("id,expires_at").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, intentId: data.id, expiresAt: data.expires_at, userId: s.userId, provider: body.provider });
  } catch (e) { return handleAuthError(e); }
}
