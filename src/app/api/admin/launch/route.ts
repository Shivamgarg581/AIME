import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, jsonError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";
import { aimeFundingAddress } from "@/lib/token-config";
import {
  EXCHANGE_PLATFORMS, EXCHANGE_STATUSES, PROPOSED_TOKENOMICS,
  launchChecklist,
} from "@/lib/launch";
export const dynamic = "force-dynamic";

/**
 * Owner launch dashboard data: real users/revenue/reserve from DB,
 * treasury SOL + AIME balances from mainnet RPC (null on RPC failure,
 * never faked), honest liquidity status (none), exchange tracker and
 * snapshot controls. No distribution or spending happens here.
 */
const RPC = "https://api.mainnet-beta.solana.com";
const TREASURY_ATA = "2veenWRsFft3NwtHLxrDxLqCdmpAyHTyjkSH2CAtC5DM";

async function rpc(method: string, params: unknown[]): Promise<any> {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message ?? "RPC error");
  return j.result;
}

async function treasury() {
  const owner = aimeFundingAddress();
  try {
    const [balance, tokenBal, supply] = await Promise.all([
      rpc("getBalance", [owner]),
      rpc("getTokenAccountBalance", [TREASURY_ATA]).catch(() => null),
      rpc("getTokenSupply", [AIME_MINT_ADDRESS]).catch(() => null),
    ]);
    return {
      ownerAddress: owner,
      treasuryAta: TREASURY_ATA,
      mint: AIME_MINT_ADDRESS,
      sol: (balance?.value ?? 0) / 1e9,
      aime: tokenBal?.value?.uiAmount ?? null,
      totalSupply: supply?.value?.uiAmount ?? null,
      rpcOk: true,
    };
  } catch {
    return {
      ownerAddress: owner, treasuryAta: TREASURY_ATA, mint: AIME_MINT_ADDRESS,
      sol: null, aime: null, totalSupply: null, rpcOk: false,
    };
  }
}

export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const dayAgo = new Date(Date.now() - 86400_000).toISOString();
    const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
    const count = async (table: string, filter?: (q: any) => any) => {
      let q = db.from(table).select("*", { count: "exact", head: true });
      if (filter) q = filter(q);
      const { count: c, error } = await q;
      return error ? null : c ?? 0;
    };
    const [
      users, activeUsers, newUsers7d, active24h, qualifiedWallets,
      fraudOpen, snapshotsRes, seasonsRes, revenueRes, reservesRes,
      exchangesRes, totalsRes, treasuryData,
    ] = await Promise.all([
      count("users"),
      count("users", (q) => q.eq("status", "active")),
      count("users", (q) => q.gte("created_at", weekAgo)),
      count("users", (q) => q.gte("last_seen_at", dayAgo)),
      count("wallet_addresses", (q) => q.eq("ownership_verified", true)),
      count("fraud_reports", (q) => q.eq("status", "open")),
      db.from("airdrop_snapshots").select("*").order("created_at", { ascending: false }).limit(10),
      db.from("seasons").select("id,name,status,starts_at,ends_at").order("created_at", { ascending: false }).limit(5),
      db.from("revenue_transactions").select("amount_minor,currency,status").limit(5000),
      db.from("reward_reserves").select("balance_minor,currency").eq("currency", "USD").maybeSingle(),
      db.from("exchange_applications").select("*").order("kind").order("name"),
      db.rpc("total_eligible_community_points"),
      treasury(),
    ]);
    const usd = (status: string) => (revenueRes.data ?? [])
      .filter((r: any) => r.currency === "USD" && r.status === status)
      .reduce((s: number, r: any) => s + Number(r.amount_minor ?? 0), 0);
    const settledMinor = usd("settled");
    const pendingMinor = usd("pending");
    const reserveMinor = Number(reservesRes.data?.balance_minor ?? 0);
    const migrationRequired = Boolean(exchangesRes.error);
    const exchanges = migrationRequired
      ? EXCHANGE_PLATFORMS.map((p) => ({
          slug: p.slug, name: p.name, kind: p.kind, requirement: p.requirement,
          status: p.slug === "solscan" || p.slug === "solana-explorer" ? "listed" : "not_started",
          notes: null, url: null,
        }))
      : exchangesRes.data ?? [];
    const seasons = seasonsRes.data ?? [];
    const snapshots = snapshotsRes.data ?? [];
    return NextResponse.json({
      ok: true,
      migrationRequired,
      users: { total: users, active: activeUsers, new7d: newUsers7d, active24h, qualifiedWallets },
      revenue: { settledMinor, pendingMinor, reserveMinor, currency: "USD" },
      funding: {
        monetagPayoutTargetMinor: 500,
        monetagProgressPct: Math.min(100, (settledMinor / 500) * 100),
        liquidityPoolCreationSol: 0.19,
        note: "Liquidity needs ~0.19 SOL pool creation plus a meaningful deposit; funded only from revenue/sponsorship with owner approval. Personal investment stays ₹0.",
      },
      treasury: treasuryData,
      liquidity: {
        live: false, status: "none",
        detail: "No DEX pool exists. AIME is not tradable yet and has no market price.",
      },
      airdrop: {
        totalEligiblePoints: Number(totalsRes.data ?? 0),
        seasons, snapshots,
        proposedTokenomics: {
          approved: true, label: "Approved tokenomics plan (13 Dec 2026) — plan only, no transfers yet",
          allocations: PROPOSED_TOKENOMICS.map((a) => ({ ...a, tokens: (1_000_000_000 * a.pct) / 100 })),
        },
      },
      exchanges,
      fraudOpen,
      checklist: launchChecklist({
        tokenDeployed: true,
        users: users ?? 0,
        settledRevenueMinor: settledMinor,
        reserveMinor,
        seasonActive: seasons.some((s: any) => s.status === "active"),
        snapshotTaken: snapshots.length > 0,
        liquidityLive: false,
        exchangesListed: exchanges.filter((e: any) => e.status === "listed" && e.kind !== "explorer").length,
        treasurySol: treasuryData.sol,
      }),
    });
  } catch (e) { return handleAuthError(e); }
}

const patchSchema = z.object({
  slug: z.string().min(1).max(60),
  status: z.enum(EXCHANGE_STATUSES),
  notes: z.string().max(1000).optional(),
  url: z.string().url().max(2048).optional().or(z.literal("")),
});

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = patchSchema.parse(await req.json());
    const db = requireDb();
    const { data, error } = await db.from("exchange_applications")
      .update({
        status: body.status,
        notes: body.notes ?? null,
        url: body.url || null,
        updated_by: admin.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", body.slug).select("*").single();
    if (error) {
      if (/exchange_applications|does not exist|schema cache/i.test(error.message))
        return jsonError(503, "migration_required", "Apply migration 0009 to edit the exchange tracker.");
      throw error;
    }
    await audit(admin.userId, "exchange.update", "exchange_applications", body.slug, body);
    return NextResponse.json({ ok: true, exchange: data });
  } catch (e) { return handleAuthError(e); }
}

/** Create a DRAFT snapshot record only — no allocation/distribution. */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = z.object({ name: z.string().min(3).max(120) }).parse(await req.json());
    const db = requireDb();
    const { data: totals } = await db.rpc("total_eligible_community_points");
    const { data, error } = await db.from("airdrop_snapshots").insert({
      name: body.name, status: "draft",
      total_points: Number(totals ?? 0), created_by: admin.userId,
    }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "snapshot.draft_create", "airdrop_snapshots", data.id, body);
    return NextResponse.json({ ok: true, snapshot: data });
  } catch (e) { return handleAuthError(e); }
}
