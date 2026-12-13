import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { fundingProgress, sumEstimatedUsd } from "@/lib/ads/revenue";
import { AIME_TOKEN, aimeFundingAddress } from "@/lib/token-config";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";
export const dynamic = "force-dynamic";

/**
 * Owner token dashboard data. Read-only: broadcasting happens only via
 * Phantom signing of transactions from ./prepare after owner approval.
 * Standard: Token-2022, Metadata Pointer + native
 * Token Metadata only (owner approved switch 12 Dec 2026; broadcast and
 * final supply approved by owner Phantom signing 13 Dec 2026). Token DEPLOYED
 * on mainnet; mint from NEXT_PUBLIC_AIME_MINT_ADDRESS.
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
      deployed: Boolean(AIME_MINT_ADDRESS),
      mintAddress: AIME_MINT_ADDRESS,
      network: "mainnet-beta",
      ownerAddress: aimeFundingAddress(),
      config: {
        name: AIME_TOKEN.name, symbol: AIME_TOKEN.symbol,
        standard: AIME_TOKEN.standard,
        extensionsEnabled: [...AIME_TOKEN.extensionsEnabled],
        extensionsDisabled: [...AIME_TOKEN.extensionsDisabled],
        proposedSupply: AIME_TOKEN.proposedSupply, decimals: AIME_TOKEN.decimals,
        supplyApproved: Boolean(AIME_MINT_ADDRESS),
        metadataUri: AIME_TOKEN.metadataUri,
        image: AIME_TOKEN.image,
        externalUrl: AIME_TOKEN.externalUrl,
        description: AIME_TOKEN.description,
      },
      // Exact Token-2022 estimate, live mainnet RPC 12 Dec 2026:
      // mint 375B rent + ATA 170B rent + 5 sig fees. No protocol fee.
      costLamports: {
        ...AIME_TOKEN.costLamports,
        recommendedFunding: AIME_TOKEN.fundingTargetLamports,
      },
      sponsorship: { connected: false, feePayerSeparated: false, campaignClosed: Boolean(AIME_MINT_ADDRESS) },
      funding,
      compatibility: [
        "Phantom — supported (name/logo from native metadata)",
        "Solflare — supported (name/logo from native metadata)",
        "Solscan — supported",
        "Solana Explorer — supported",
        "Jupiter — supported",
        "Raydium CPMM/CLMM — supported; legacy AMM v4 — not supported",
      ],
      // Approved planning allocation only. This is NOT an on-chain distribution or vesting lock.
      allocationsApproved: {
        "Community & airdrop": 50, "Ecosystem treasury": 20,
        "Future liquidity": 10, "Development": 10,
        "Founder": 5, "Partnerships": 5,
      },
      allocationStatus: "planning_only_no_transfers",
      allocationsUnapproved: {
        "Community & airdrop": 50, "Ecosystem treasury": 20,
        "Future liquidity": 10, "Development": 10,
        "Founder": 5, "Partnerships": 5,
      },
    });
  } catch (e) { return handleAuthError(e); }
}
