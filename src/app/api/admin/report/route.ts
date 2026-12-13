import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { BOT_URL, CHANNEL_URL, GROUP_URL, AIME_MINT_ADDRESS } from "@/lib/public-data";
import { getLiquidityProgress } from "@/lib/liquidity-server";
export const dynamic = "force-dynamic";

/** Daily development/revenue/community report (markdown, copy-ready). */
export async function GET() {
  try {
    await requireAdmin();
    const db = supabaseAdmin();
    let users = 0, newUsers24h = 0, totalPoints = 0, settledUsd = 0, pendingUsd = 0;
    if (db) {
      const since = new Date(Date.now() - 86400_000).toISOString();
      const [u, nu, pts, rev] = await Promise.all([
        db.from("users").select("*", { count: "exact", head: true }),
        db.from("users").select("*", { count: "exact", head: true }).gte("created_at", since),
        db.from("users").select("points_balance").limit(10000),
        db.from("revenue_transactions").select("amount_minor,status").eq("currency", "USD"),
      ]);
      users = u.count ?? 0; newUsers24h = nu.count ?? 0;
      totalPoints = (pts.data ?? []).reduce((s, r) => s + Number(r.points_balance ?? 0), 0);
      for (const r of rev.data ?? []) {
        if (r.status === "settled") settledUsd += Number(r.amount_minor ?? 0) / 100;
        if (r.status === "pending") pendingUsd += Number(r.amount_minor ?? 0) / 100;
      }
    }
    const liq = await getLiquidityProgress();
    const date = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Calcutta", day: "numeric", month: "short", year: "numeric" });
    const report = [
      `# AIME Daily Report — ${date}`,
      ``,
      `## Community`,
      `- Registered users: ${users} (+${newUsers24h} last 24h)`,
      `- Total verified points: ${totalPoints.toLocaleString("en-US")}`,
      `- Bot: ${BOT_URL} · Channel: ${CHANNEL_URL} · Group: ${GROUP_URL}`,
      ``,
      `## Revenue (real, settled only counts)`,
      `- Settled: $${settledUsd.toFixed(2)} · Pending: $${pendingUsd.toFixed(2)}`,
      `- Liquidity funding: ${liq.earmarkedSol.toFixed(4)}/${liq.targetSol} SOL earmarked (${liq.pct.toFixed(1)}%)`,
      ``,
      `## Token`,
      `- Mint: ${AIME_MINT_ADDRESS} (1B supply, Token-2022, approved tokenomics plan)`,
      `- Trading: not live yet — no liquidity pool, no market price. Price target ₹0.0001 is a target only.`,
      ``,
      `Rewards come from real settled revenue, shared by points.`,
    ].join("\n");
    return NextResponse.json({ ok: true, date, users, newUsers24h, totalPoints, settledUsd, pendingUsd, liquidity: liq, report });
  } catch (e) { return handleAuthError(e); }
}
