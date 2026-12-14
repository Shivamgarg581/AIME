import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { env } from "@/lib/env";
import { ADSGRAM_PLATFORM_ID, DAILY_AD_TARGET } from "@/lib/ads/adsgram";
export const dynamic = "force-dynamic";

/** Admin AdsGram dashboard: config, stats, diagnostics, emergency stop. */
export async function GET() {
  try {
    await requireAdmin(); const db = requireDb();
    const start = new Date(); start.setUTCHours(0, 0, 0, 0);
    const [{ data: attempts }, { data: events }, { data: provider }, { data: placements }, { data: intents }] =
      await Promise.all([
        db.from("postback_attempts").select("provider,event_type,result_code,created_at").order("created_at", { ascending: false }).limit(500),
        db.from("ad_events").select("user_id,points_awarded,ledger_entry_id,metadata,created_at").order("created_at", { ascending: false }).limit(1000),
        db.from("ad_providers").select("id,is_active,config").eq("slug", "adsgram").maybeSingle(),
        db.from("ad_placements").select("*").order("slug"),
        db.from("ad_intents").select("status,placement_key,created_at").gte("created_at", start.toISOString()).limit(1000),
      ]);
    const adsgramAttempts = (attempts ?? []).filter((a: any) => a.provider === "adsgram");
    const byResult: Record<string, number> = {};
    for (const a of adsgramAttempts) byResult[a.result_code] = (byResult[a.result_code] ?? 0) + 1;
    const credited = (events ?? []).filter((e: any) => Number(e.points_awarded) > 0 && e.ledger_entry_id);
    const todayCredited = credited.filter((e: any) => e.created_at >= start.toISOString());
    const viewers = new Set(todayCredited.map((e: any) => e.user_id));
    const byPlacement: Record<string, number> = {};
    for (const e of credited) {
      const k = String(e.metadata?.placementKey ?? "unknown");
      byPlacement[k] = (byPlacement[k] ?? 0) + 1;
    }
    return NextResponse.json({
      ok: true,
      config: {
        platformId: ADSGRAM_PLATFORM_ID,
        rewardBlockId: env.adsgramRewardBlockId,
        interstitialBlockId: env.adsgramInterstitialBlockId,
        taskBlockId: env.adsgramTaskBlockId,
        secretConfigured: Boolean(env.adsgramPostbackSecret),
        providerActive: Boolean(provider?.is_active),
        dailyTarget: DAILY_AD_TARGET,
        placements: (placements ?? []).filter((p: any) => p.provider_id === provider?.id),
      },
      byResult, byPlacement,
      totals: {
        attempts: adsgramAttempts.length, adEvents: (events ?? []).length,
        credited: credited.length,
        pointsCredited: credited.reduce((n: number, e: any) => n + Number(e.points_awarded), 0),
        rejected: adsgramAttempts.filter((a: any) => String(a.result_code).startsWith("bad_") || String(a.result_code).startsWith("no_credit") || a.result_code === "no_pending_intent").length,
        pendingIntentsToday: (intents ?? []).filter((i: any) => i.status === "pending").length,
        uniqueViewersToday: viewers.size,
        creditedToday: todayCredited.length,
        avgAdsPerViewerToday: viewers.size ? todayCredited.length / viewers.size : 0,
        // Revenue/fill-rate come from AdsGram dashboard; not faked here.
        revenue: null, fillRate: null,
      },
      recentAttempts: adsgramAttempts.slice(0, 30),
    });
  } catch (e) { return handleAuthError(e); }
}

const patchSchema = z.object({
  emergencyStop: z.boolean().optional(),
  pointsReward: z.number().int().min(0).max(1000).optional(),
  cooldownSeconds: z.number().int().min(0).max(3600).optional(),
  dailyCap: z.number().int().min(1).max(100).optional(),
});
export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin(); const db = requireDb();
    const body = patchSchema.parse(await req.json());
    const { data: provider } = await db.from("ad_providers").select("id").eq("slug", "adsgram").maybeSingle();
    if (!provider) return NextResponse.json({ ok: false, message: "AdsGram provider row missing" }, { status: 404 });
    if (body.emergencyStop !== undefined)
      await db.from("ad_providers").update({ is_active: !body.emergencyStop }).eq("id", provider.id);
    const placementPatch: Record<string, unknown> = {};
    if (body.pointsReward !== undefined) placementPatch.points_reward = body.pointsReward;
    if (body.cooldownSeconds !== undefined) placementPatch.cooldown_seconds = body.cooldownSeconds;
    if (body.dailyCap !== undefined) placementPatch.daily_cap = body.dailyCap;
    if (Object.keys(placementPatch).length)
      await db.from("ad_placements").update(placementPatch).eq("provider_id", provider.id).eq("format", "rewarded");
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
