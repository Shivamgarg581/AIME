import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { integrationStatus } from "@/lib/env";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await requireAdmin(); const db = requireDb();
    const count = async (table: string, filter?: (q: any) => any) => {
      let q = db.from(table).select("*", { count: "exact", head: true });
      if (filter) q = filter(q);
      const { count: c } = await q; return c ?? 0;
    };
    const [{ data: reserves }, { data: revenue }, { data: auditLogs },
      { data: allRevenue }, { data: providers }, { data: adEvents },
      { data: allocations }, { data: settings }, { data: seasons },
      { data: userPoints }] = await Promise.all([
      db.from("reward_reserves").select("*").order("updated_at", { ascending: false }).limit(5),
      db.from("revenue_transactions").select("*").order("created_at", { ascending: false }).limit(20),
      db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(20),
      db.from("revenue_transactions").select("provider_id,amount_minor,currency,status,metadata").limit(5000),
      db.from("ad_providers").select("id,slug,name,is_active").order("name"),
      db.from("ad_events").select("provider_id").limit(10000),
      db.from("revenue_allocations").select("bucket,amount_minor,currency").limit(5000),
      db.from("settings").select("*").eq("key", "allocation_bps").maybeSingle(),
      db.from("seasons").select("*").order("created_at", { ascending: false }).limit(5),
      db.from("users").select("points_balance").limit(10000),
    ]);
    // Real aggregates for the designer KPI/provider/split panels (USD shown;
    // other currencies stay in the raw transactions list, never converted).
    const usd = (rows: any[] | null, status?: string) => (rows ?? [])
      .filter((r) => r.currency === "USD" && (!status || r.status === status))
      .reduce((sum, r) => sum + Number(r.amount_minor ?? 0), 0);
    const eventsByProvider = new Map<string, number>();
    for (const e of adEvents ?? []) eventsByProvider.set(e.provider_id, (eventsByProvider.get(e.provider_id) ?? 0) + 1);
    const providerRows = (providers ?? []).map((p: any) => {
      const rows = (allRevenue ?? []).filter((r: any) => r.provider_id === p.id ||
        (!r.provider_id && r.metadata?.source === p.slug));
      return { id: p.id, slug: p.slug, name: p.name, isActive: p.is_active,
        verifiedEvents: eventsByProvider.get(p.id) ?? 0,
        pendingMinor: usd(rows, "pending"), settledMinor: usd(rows, "settled") };
    });
    const allocationTotals: Record<string, number> = {};
    for (const a of allocations ?? []) if (a.currency === "USD")
      allocationTotals[a.bucket] = (allocationTotals[a.bucket] ?? 0) + Number(a.amount_minor ?? 0);
    const reserveUsd = (reserves ?? []).find((r: any) => r.currency === "USD");
    return NextResponse.json({ ok: true, integrations: integrationStatus(),
      counts: { users: await count("users"), activeUsers: await count("users", (q) => q.eq("status", "active")), tasks: await count("tasks"), pendingSubmissions: await count("task_submissions", (q) => q.eq("status", "pending")),
        fraudOpen: await count("fraud_reports", (q) => q.eq("status", "open")), referralsPending: await count("referrals", (q) => q.eq("status", "pending")) },
      reserves: reserves ?? [], revenue: revenue ?? [], auditLogs: auditLogs ?? [],
      settledMinor: usd(allRevenue, "settled"), pendingMinor: usd(allRevenue, "pending"),
      reserveMinor: Number(reserveUsd?.balance_minor ?? 0),
      allocationBps: settings?.value ?? { community: 5000, business: 2500, operations: 1500, security: 1000 },
      allocationTotals, providers: providerRows, seasons: seasons ?? [],
      totalVerifiedPoints: (userPoints ?? []).reduce((s: number, u: any) => s + Number(u.points_balance ?? 0), 0),
      qualifiedWallets: await count("wallet_addresses", (q) => q.eq("ownership_verified", true)) });
  } catch (e) { return handleAuthError(e); }
}
