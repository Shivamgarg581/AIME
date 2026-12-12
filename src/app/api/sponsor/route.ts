import { NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
export const dynamic = "force-dynamic";

/**
 * Public AIME deployment sponsorship status. Read-only.
 * Receiving address comes ONLY from NEXT_PUBLIC_AIME_FUNDING_ADDRESS
 * (owner's public address, set by the owner). Empty/invalid = honest
 * "coming soon", never an invented address. Balance is read live from
 * Solana mainnet RPC server-side; on RPC failure balance is null
 * (unknown), never faked.
 * A sponsor contribution is voluntary sponsorship of the one-time
 * deployment cost only: it gives NO ownership, control, mint/freeze/
 * metadata authority, and NO token return is promised.
 */
const TARGET_LAMPORTS = 5_000_000; // 0.005 SOL funding target
const COST_LAMPORTS = {
  mintRent: 1_295_225,
  treasuryAtaRent: 767_350,
  fees: 25_000,
  total: 2_087_575, // 0.002087575 SOL exact estimate, live RPC 12 Dec 2026
};
const MAINNET_GENESIS = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

export async function GET() {
  const raw = (process.env.NEXT_PUBLIC_AIME_FUNDING_ADDRESS ?? "").trim();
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
  });
}
