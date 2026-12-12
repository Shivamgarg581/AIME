import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
export const dynamic = "force-dynamic";

/**
 * Owner token dashboard data. Read-only: nothing here can broadcast a
 * mainnet transaction. Figures from scripts/token estimate against live
 * mainnet RPC (docs/TOKEN.md). Token is NOT deployed; no mint exists.
 */
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({
      ok: true,
      deployed: false,
      mintAddress: null,
      network: "mainnet-beta",
      config: {
        name: "AIME", symbol: "AIME",
        proposedSupply: "1000000000", decimals: 9,
        supplyApproved: false,
        metadataUri: "https://aimecrypto.vercel.app/token-metadata.json",
        image: "/designer/aime-coin.png",
        externalUrl: "https://aimecrypto.vercel.app",
        description:
          "AIME is the community rewards token of the AIME ecosystem: earn AIME Points from tasks, games, ads and referrals, and qualify for future revenue-funded rewards. Points are not cryptocurrency; rewards depend on real settled revenue and published rules. No guaranteed earnings.",
      },
      // Corrected figures (sponsorship research): Metaplex charges a
      // 0.01 SOL protocol fee on metadata creation.
      costLamports: {
        mintRent: 540750, ataRent: 754475, metadataRent: 2078025,
        metaplexFee: 10000000, fees: 25000,
        totalWithMetadata: 13398250, totalWithoutMetadata: 1320225,
        recommendedFunding: 20000000,
      },
      sponsorship: { connected: false, feePayerSeparated: true },
      allocationsUnapproved: {
        "Community airdrop": 40, "Future earning rewards": 25,
        "Ecosystem treasury": 15, "Development": 8, "Founder": 5,
        "Partnerships": 4, "Future liquidity": 3,
      },
    });
  } catch (e) { return handleAuthError(e); }
}
