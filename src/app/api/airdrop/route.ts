import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { estimateAllocation } from "@/lib/estimate";
import {
  PROPOSED_TOKENOMICS, COMMUNITY_POOL_TOKENS,
  estimateTokenAllocation, eligibilityCriteria,
} from "@/lib/launch";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";
export const dynamic = "force-dynamic";
/** Real airdrop dashboard data: points, season, reserve, estimate, wallet, claim. */
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: user }, { data: reserveRows }, { data: totals }, { data: season },
      { data: wallet }, { data: allocation }, { data: allocationSetting }] = await Promise.all([
      db.from("users").select("points_balance,pending_points,status").eq("id", s.userId).maybeSingle(),
      db.from("reward_reserves").select("balance_minor,total_allocated_minor,total_disbursed_minor,currency")
        .order("updated_at", { ascending: false }).limit(1),
      db.rpc("total_eligible_community_points"),
      db.from("seasons").select("id,slug,name,description,status,starts_at,ends_at")
        .order("created_at", { ascending: true }).limit(1).maybeSingle(),
      db.from("wallet_addresses").select("address,ownership_verified,verified_at,created_at")
        .eq("user_id", s.userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("airdrop_allocations").select("points_at_snapshot,token_base_units,claim_status,claimed_at,tx_signature,created_at")
        .eq("user_id", s.userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("settings").select("value").eq("key", "allocation_bps").maybeSingle(),
    ]);
    const reserve = reserveRows?.[0] ?? null;
    const estimate = estimateAllocation({
      userVerifiedPoints: user?.points_balance ?? 0,
      userPendingPoints: user?.pending_points ?? 0,
      totalEligibleCommunityPoints: Number(totals ?? 0),
      communityReserveMinor: Number(reserve?.balance_minor ?? 0),
      currency: reserve?.currency ?? "USD",
    });
    const checker = eligibilityCriteria({
      accountActive: user?.status === "active",
      verifiedPoints: user?.points_balance ?? 0,
      walletVerified: !!wallet?.ownership_verified,
      walletLinked: !!wallet,
    });
    const eligible = checker.eligible;
    const tokenEstimate = estimateTokenAllocation({
      userVerifiedPoints: user?.points_balance ?? 0,
      totalEligibleCommunityPoints: Number(totals ?? 0),
    });
    return NextResponse.json({ ok: true,
      points: { verified: user?.points_balance ?? 0, pending: user?.pending_points ?? 0 },
      eligible,
      eligibility: { hasVerifiedPoints: (user?.points_balance ?? 0) > 0,
        walletVerified: !!wallet?.ownership_verified, accountActive: user?.status === "active" },
      eligibilityChecker: checker,
      tokenEstimate,
      totalEligibleCommunityPoints: Number(totals ?? 0),
      proposedTokenomics: {
        approved: true,
        label: "Approved tokenomics plan (13 Dec 2026) — plan only, no transfers yet",
        supply: 1_000_000_000,
        communityPoolTokens: COMMUNITY_POOL_TOKENS,
        allocations: PROPOSED_TOKENOMICS.map((a) => ({
          ...a, tokens: (1_000_000_000 * a.pct) / 100,
        })),
      },
      token: { mint: AIME_MINT_ADDRESS, network: "Solana Mainnet", standard: "Token-2022" },
      season: season ?? null, reserve, estimate,
      allocationBps: allocationSetting?.value ?? null,
      wallet: wallet ?? null,
      claim: allocation ?? null, // null = no snapshot/allocation yet, claim locked
      disclaimer: "Estimates only. Token estimate uses the approved tokenomics plan (50% community pool); it is not a guaranteed allocation; monetary rewards come from real settled revenue. No snapshot or claim date is confirmed." });
  } catch (e) { return handleAuthError(e); }
}
