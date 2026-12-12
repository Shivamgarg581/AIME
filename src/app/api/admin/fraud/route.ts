import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await requireAdmin(); const db = requireDb();
    const [{ data: reports }, { data: referrals }, { data: auditLogs }] = await Promise.all([
      db.from("fraud_reports").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("referrals").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(30)]);
    return NextResponse.json({ ok: true, fraudReports: reports ?? [], referrals: referrals ?? [],
      auditLogs: auditLogs ?? [] });
  } catch (e) { return handleAuthError(e); }
}
export async function PATCH(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = await req.json();
    if (body.action === "resolve_fraud") {
      const { error } = await db.from("fraud_reports").update({ status: body.status, reviewed_by: admin.userId, reviewed_at: new Date().toISOString(), evidence: { resolution: body.resolution ?? null } }).eq("id", body.id);
      if (error) throw error;
    } else if (body.action === "set_referral_status") {
      const { error } = await db.from("referrals").update({ status: body.status }).eq("id", body.id);
      if (error) throw error;
    } else return NextResponse.json({ ok: false, code: "unknown_action" }, { status: 400 });
    await audit(admin.userId, body.action, "fraud", body.id, body);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
