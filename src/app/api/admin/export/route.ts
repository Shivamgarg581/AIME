import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
export async function GET(req: NextRequest) {
  try { await requireAdmin(); const db = requireDb();
    const type = req.nextUrl.searchParams.get("type") ?? "users";
    const table = { users: "users", ledger: "points_ledger", wallets: "wallet_addresses", revenue: "revenue_transactions" }[type];
    if (!table) return NextResponse.json({ ok: false, code: "bad_type" }, { status: 400 });
    const { data } = await db.from(table).select("*").limit(5000);
    return new NextResponse(toCsv((data ?? []) as Record<string, unknown>[]), { headers: { "content-type": "text/csv", "content-disposition": `attachment; filename="aime-${type}.csv"` } });
  } catch (e) { return handleAuthError(e); }
}
