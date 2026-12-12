import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try { await requireAdmin(); const db = requireDb();
    const q = req.nextUrl.searchParams.get("q") ?? "";
    let query = db.from("users").select("id,telegram_id,username,first_name,points_balance,pending_points,status,referral_code,created_at").order("created_at", { ascending: false }).limit(100);
    if (q) query = query.ilike("username", `%${q}%`);
    const { data } = await query;
    return NextResponse.json({ ok: true, users: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}
export async function PATCH(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = await req.json();
    if (body.action === "set_status") {
      const { error } = await db.from("users").update({ status: body.status }).eq("id", body.userId);
      if (error) throw error;
      await audit(admin.userId, "user.set_status", "users", body.userId, { status: body.status });
      return NextResponse.json({ ok: true });
    }
    if (body.action === "adjust_points") {
      // Manual adjustments go through the append-only ledger with a reason; never direct balance edits.
      const { data, error } = await db.rpc("credit_points", { p_user_id: body.userId, p_amount: body.amount, p_reason: body.reason ?? "admin adjustment", p_source_type: "admin", p_source_id: admin.userId, p_idempotency_key: `admin:${admin.userId}:${body.idempotencyKey}`, p_status: "verified", p_season_id: null });
      if (error) throw error;
      await audit(admin.userId, "points.adjust", "points_ledger", body.userId, body);
      return NextResponse.json({ ok: true, result: data });
    }
    return NextResponse.json({ ok: false, code: "unknown_action" }, { status: 400 });
  } catch (e) { return handleAuthError(e); }
}
