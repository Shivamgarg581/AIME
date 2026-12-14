import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { AD_PROVIDERS, AD_REWARD_POINTS, AD_COOLDOWN_SECONDS, AD_DAILY_CAP, type AdProviderId } from "@/lib/ads/providers";
import { DAILY_AD_OPPORTUNITIES, DAILY_AD_TARGET, missionProgress, validBlockId } from "@/lib/ads/adsgram";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Rewarded-ad center status: which providers are really live (env
 * credentials configured AND provider row + rewarded placement active in
 * DB), the placement's real reward/cooldown/daily-cap, today's verified
 * rewarded count and recent ad rewards from the ledger. When nothing is
 * configured the center shows the honest unavailable state — rewards are
 * credited only by verified provider postbacks, never simulated.
 */
export async function GET(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const { data: meRow } = await db.from("users").select("points_balance").eq("id", s.userId).maybeSingle();
    const balance = Number(meRow?.points_balance ?? 0);
    const intentId = req.nextUrl.searchParams.get("intent");
    if (intentId !== null) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(intentId))
        return NextResponse.json({ ok: false }, { status: 400 });
      const { data: provider } = await db.from("ad_providers").select("id").eq("slug", "adsgram").maybeSingle();
      if (!provider) return NextResponse.json({ ok: true, reward: null, balance });
      const { data: event } = await db.from("ad_events").select("points_awarded,ledger_entry_id")
        .eq("provider_id", provider.id).eq("user_id", s.userId)
        .eq("provider_event_id", `adsgram:${intentId}`).maybeSingle();
      if (!event) return NextResponse.json({ ok: true, reward: null, balance });
      if (!event.ledger_entry_id) return NextResponse.json({ ok: true, reward: { status: "no_credit", amount: 0 }, balance });
      const { data: ledger } = await db.from("points_ledger").select("status,amount_points")
        .eq("id", event.ledger_entry_id).eq("user_id", s.userId).maybeSingle();
      return NextResponse.json({ ok: true, reward: ledger ? { status: ledger.status, amount: Number(ledger.amount_points) } : null, balance });
    }
    const startOfToday = new Date(); startOfToday.setUTCHours(0, 0, 0, 0);

    const [{ data: providerRows, error: providerError }, { data: placements, error: placementError }, { data: todayEvents, error: eventError }, { data: recentRewards, error: ledgerError }] =
      await Promise.all([
        db.from("ad_providers").select("id,slug,name,is_active"),
        db.from("ad_placements").select("*").eq("format", "rewarded").eq("is_active", true),
        db.from("ad_events").select("id,provider_id,placement_id,points_awarded,created_at")
          .eq("user_id", s.userId).eq("event_type", "rewarded").gt("points_awarded", 0)
          .gte("created_at", startOfToday.toISOString()).order("created_at", { ascending: false }),
        db.from("points_ledger").select("id,reason,amount_points,status,created_at")
          .eq("user_id", s.userId).eq("source_type", "ad")
          .order("created_at", { ascending: false }).limit(50),
      ]);

    for (const error of [providerError, placementError, eventError, ledgerError]) if (error) throw error;
    const providers = (Object.keys(AD_PROVIDERS) as AdProviderId[]).map((id) => {
      const meta = AD_PROVIDERS[id];
      const row = (providerRows ?? []).find((p: any) => p.slug === id);
      const placement = (placements ?? []).find((p: any) => p.provider_id === row?.id);
      const available = Boolean(meta.configured && row?.is_active && placement?.is_active);
      return {
        id, name: meta.name,
        configured: meta.configured,
        dbActive: Boolean(row?.is_active),
        placementActive: Boolean(placement?.is_active),
        available,
        rewardPoints: Number(placement?.points_reward ?? AD_REWARD_POINTS),
        cooldownSeconds: Number(placement?.cooldown_seconds ?? AD_COOLDOWN_SECONDS),
        dailyCap: placement?.daily_cap ?? AD_DAILY_CAP,
        todayCount: (todayEvents ?? []).filter((e: any) => e.provider_id === row?.id).length,
      };
    });

    const live = providers.filter((p) => p.available);
    const primary = live[0] ?? null;
    const todayCount = (todayEvents ?? []).length;
    const dailyCap = primary?.dailyCap ?? AD_DAILY_CAP;
    const lastRewardAt = (todayEvents ?? [])[0]?.created_at ?? null;
    const cooldownSeconds = primary?.cooldownSeconds ?? AD_COOLDOWN_SECONDS;
    const nextAvailableAt = lastRewardAt
      ? new Date(new Date(lastRewardAt).getTime() + cooldownSeconds * 1000).toISOString() : null;

    return NextResponse.json({
      ok: true, balance,
      providers,
      anyAvailable: live.length > 0,
      rewardPoints: primary?.rewardPoints ?? AD_REWARD_POINTS,
      cooldownSeconds, dailyCap, todayCount,
      remainingToday: Math.max(0, dailyCap - todayCount),
      lastRewardAt, nextAvailableAt,
      recentRewards: (recentRewards ?? []).map((r: any) => ({
        id: r.id, title: r.reason, amount: Number(r.amount_points),
        status: r.status, createdAt: r.created_at,
      })),
      formats: {
        reward: validBlockId("reward", env.adsgramRewardBlockId),
        interstitial: validBlockId("interstitial", env.adsgramInterstitialBlockId),
        task: validBlockId("task", env.adsgramTaskBlockId),
      },
      dailyTarget: DAILY_AD_TARGET,
      opportunities: DAILY_AD_OPPORTUNITIES,
      mission: missionProgress(todayCount),
      note: live.length
        ? "Points credit only after the ad provider verifies completion on our server (cooldown + daily cap apply)."
        : "AdsGram ads are not available yet (block moderation/configuration pending), so no ad rewards are simulated. Verified completions will credit points here once live.",
    });
  } catch (e) { return handleAuthError(e); }
}
