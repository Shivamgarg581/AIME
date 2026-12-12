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
    const [{ data: reserves }, { data: revenue }, { data: auditLogs }] = await Promise.all([
      db.from("reward_reserves").select("*").order("updated_at", { ascending: false }).limit(5),
      db.from("revenue_transactions").select("*").order("created_at", { ascending: false }).limit(20),
      db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(20),
    ]);
    return NextResponse.json({ ok: true, integrations: integrationStatus(),
      counts: { users: await count("users"), tasks: await count("tasks"), pendingSubmissions: await count("task_submissions", (q) => q.eq("status", "pending")),
        fraudOpen: await count("fraud_reports", (q) => q.eq("status", "open")), referralsPending: await count("referrals", (q) => q.eq("status", "pending")) },
      reserves: reserves ?? [], revenue: revenue ?? [], auditLogs: auditLogs ?? [] });
  } catch (e) { return handleAuthError(e); }
}
