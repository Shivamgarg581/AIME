import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
import { toCsv } from "@/lib/csv";
export async function GET(req: NextRequest) {
  try { await requireAdmin(); const db = requireDb();
    const type = req.nextUrl.searchParams.get("type") ?? "users";
    const spec = {
      users: ["users", "id,telegram_id,username,first_name,points_balance,pending_points,status,referral_code,created_at"],
      ledger: ["points_ledger", "id,user_id,amount_points,reason,source_type,status,created_at"],
      wallets: ["wallet_addresses", "id,user_id,network,address,ownership_verified,verified_at,created_at"],
      revenue: ["revenue_transactions", "*"],
    }[type] as [string, string] | undefined;
    if (!spec) return NextResponse.json({ ok: false, code: "bad_type" }, { status: 400 });
    const { data } = await db.from(spec[0]).select(spec[1]).limit(5000);
    return new NextResponse(toCsv((data ?? []) as unknown as Record<string, unknown>[]), { headers: { "content-type": "text/csv", "content-disposition": `attachment; filename="aime-${type}.csv"` } });
  } catch (e) { return handleAuthError(e); }
}
