import { supabaseAdmin } from "./supabase-server";
import { AIME_TOKEN } from "./token-config";
import { liquidityProgress, type LiquidityProgress } from "./tokenomics";

/** Read-only liquidity funding status: settled revenue (DB) + treasury
 *  SOL balance (mainnet RPC). Failures -> honest null/zero, never faked. */
export async function getLiquidityProgress(): Promise<LiquidityProgress> {
  let settledRevenueUsd = 0;
  const db = supabaseAdmin();
  if (db) {
    try {
      const { data } = await db.from("revenue_transactions")
        .select("amount_minor").eq("status", "settled").eq("currency", "USD");
      settledRevenueUsd = (data ?? []).reduce((a, r) => a + Number(r.amount_minor ?? 0), 0) / 100;
    } catch { settledRevenueUsd = 0; }
  }
  let treasurySol: number | null = null;
  try {
    const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
    const r = await fetch(rpc, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [AIME_TOKEN.ownerAddress] }),
      cache: "no-store",
    });
    const j = await r.json();
    if (typeof j?.result?.value === "number") treasurySol = j.result.value / 1e9;
  } catch { treasurySol = null; }
  return liquidityProgress({ treasurySol, settledRevenueUsd });
}
