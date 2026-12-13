import { NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { AIME_TOKEN, MAINNET_GENESIS_HASH, aimeFundingAddress } from "@/lib/token-config";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";
export const dynamic = "force-dynamic";

/**
 * Public AIME deployment sponsorship status. Read-only.
 * Receiving address is the owner's public address from
 * src/lib/token-config.ts, overridable via NEXT_PUBLIC_AIME_FUNDING_ADDRESS.
 * Invalid env value falls back to "coming soon", never an invented
 * address. Balance is read live from
 * Solana mainnet RPC server-side; on RPC failure balance is null
 * (unknown), never faked.
 * A sponsor contribution is voluntary sponsorship of the one-time
 * deployment cost only: it gives NO ownership, control, mint/freeze/
 * metadata authority, and NO token return is promised.
 */
const TARGET_LAMPORTS = AIME_TOKEN.fundingTargetLamports; // 0.005 SOL
const COST_LAMPORTS = {
  mintRent: AIME_TOKEN.costLamports.mintRent,
  treasuryAtaRent: AIME_TOKEN.costLamports.ataRent,
  fees: AIME_TOKEN.costLamports.fees,
  total: AIME_TOKEN.costLamports.total, // 0.002087575 SOL exact estimate
};
const MAINNET_GENESIS = MAINNET_GENESIS_HASH;

export async function GET() {
  const raw = aimeFundingAddress();
  let address: string | null = null;
  if (raw) {
    try {
      address = new PublicKey(raw).toBase58();
    } catch {
      address = null; // invalid env value: show coming soon, never echo garbage
    }
  }

  let balanceLamports: number | null = null;
  if (address) {
    try {
      const rpc =
        process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
      const connection = new Connection(rpc, "confirmed");
      const genesis = await connection.getGenesisHash();
      if (genesis === MAINNET_GENESIS) {
        balanceLamports = await connection.getBalance(new PublicKey(address));
      }
    } catch {
      balanceLamports = null;
    }
  }

  return NextResponse.json({
    ok: true,
    configured: address !== null,
    address,
    network: "mainnet-beta",
    balanceLamports,
    targetLamports: TARGET_LAMPORTS,
    costLamports: COST_LAMPORTS,
    progressPercent:
      balanceLamports === null
        ? null
        : Math.min(100, (balanceLamports / TARGET_LAMPORTS) * 100),
    funded:
      balanceLamports === null ? null : balanceLamports >= COST_LAMPORTS.total,
    // Campaign closes automatically once the full 0.005 SOL target is met.
    campaignClosed: Boolean(AIME_MINT_ADDRESS) || (balanceLamports === null ? null : balanceLamports >= TARGET_LAMPORTS),
    mintAddress: AIME_MINT_ADDRESS,
    campaignPurpose: "historical_token_deployment",
  });
}
