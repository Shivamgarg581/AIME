import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { fundingProgress, sumEstimatedUsd } from "@/lib/ads/revenue";
export const dynamic = "force-dynamic";

/**
 * Owner token dashboard data. Read-only: nothing here can broadcast a
 * mainnet transaction. Standard: Token-2022, Metadata Pointer + native
 * Token Metadata only (owner approved switch 12 Dec 2026; broadcast and
 * final supply NOT approved). Cost figures from `npm run token:estimate`
 * against live mainnet RPC (docs/TOKEN.md). Token NOT deployed.
 */
export async function GET() {
  try {
    await requireAdmin();

    // Monetag funding progress: exact estimated_price sums (pending, not
    // settled) + settled revenue. Best-effort: dashboard works without DB.
    let funding = null;
    const db = supabaseAdmin();
    if (db) {
      try {
        const [{ data: provider }, { data: settled }] = await Promise.all([
          db.from("ad_providers").select("id").eq("slug", "monetag").maybeSingle(),
          db.from("revenue_transactions").select("amount_minor,currency")
            .eq("status", "settled").eq("currency", "USD"),
        ]);
        let estimatedPendingUsd = 0;
        if (provider) {
          const { data: events } = await db.from("ad_events")
            .select("metadata").eq("provider_id", provider.id).limit(10000);
          estimatedPendingUsd = sumEstimatedUsd(events ?? []);
        }
        const settledUsd = (settled ?? []).reduce(
          (a, r) => a + Number(r.amount_minor ?? 0), 0) / 100;
        funding = fundingProgress({ estimatedPendingUsd, settledUsd, targetSol: 0.005 });
      } catch { funding = null; }
    }

    return NextResponse.json({
      ok: true,
      deployed: false,
      mintAddress: process.env.NEXT_PUBLIC_AIME_MINT_ADDRESS || null,
      network: "mainnet-beta",
      config: {
        name: "AIME", symbol: "AIME",
        standard: "Token-2022",
        extensionsEnabled: ["Metadata Pointer", "Native Token Metadata"],
        extensionsDisabled: ["Transfer fee", "Transfer hook", "Permanent delegate", "All other extensions"],
        proposedSupply: "1000000000", decimals: 9,
        supplyApproved: false,
        metadataUri: "https://aimecrypto.vercel.app/token-metadata.json",
        image: "/designer/aime-coin.png",
        externalUrl: "https://aimecrypto.vercel.app",
        description:
          "AIME is the community rewards token of the AIME ecosystem: earn AIME Points from tasks, games, ads and referrals, and qualify for future revenue-funded rewards. Points are not cryptocurrency; rewards depend on real settled revenue and published rules. No guaranteed earnings.",
      },
      // Exact Token-2022 estimate, live mainnet RPC 12 Dec 2026:
      // mint 375B rent + ATA 170B rent + 5 sig fees. No protocol fee.
      costLamports: {
        mintRent: 1295225, ataRent: 767350, fees: 25000,
        total: 2087575,
        recommendedFunding: 5000000,
      },
      sponsorship: { connected: false, feePayerSeparated: true },
      funding,
      compatibility: [
        "Phantom — supported (name/logo from native metadata)",
        "Solflare — supported (name/logo from native metadata)",
        "Solscan — supported",
        "Solana Explorer — supported",
        "Jupiter — supported",
        "Raydium CPMM/CLMM — supported; legacy AMM v4 — not supported",
      ],
      allocationsUnapproved: {
        "Community airdrop": 40, "Future earning rewards": 25,
        "Ecosystem treasury": 15, "Development": 8, "Founder": 5,
        "Partnerships": 4, "Future liquidity": 3,
      },
    });
  } catch (e) { return handleAuthError(e); }
}
