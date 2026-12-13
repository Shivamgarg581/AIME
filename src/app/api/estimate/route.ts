import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { estimateAllocation } from "@/lib/estimate";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: user }, { data: reserveRows }, { data: totals }] = await Promise.all([
      db.from("users").select("points_balance,pending_points").eq("id", s.userId).maybeSingle(),
      db.from("reward_reserves").select("balance_minor,currency").order("updated_at", { ascending: false }).limit(1),
      db.rpc("total_eligible_community_points"),
    ]);
    const reserve = reserveRows?.[0];
    const estimate = estimateAllocation({
      userVerifiedPoints: user?.points_balance ?? 0,
      userPendingPoints: user?.pending_points ?? 0,
      totalEligibleCommunityPoints: Number(totals ?? 0),
      communityReserveMinor: Number(reserve?.balance_minor ?? 0),
      currency: reserve?.currency ?? "USD",
    });
    return NextResponse.json({ ok: true, estimate, currency: reserve?.currency ?? "USD", reserveMinor: Number(reserve?.balance_minor ?? 0), totalEligibleCommunityPoints: Number(totals ?? 0), disclaimer: "Estimate only, based on real settled revenue. Based on settled revenue reserve and total eligible community points. No token price exists yet." });
  } catch (e) { return handleAuthError(e); }
}
