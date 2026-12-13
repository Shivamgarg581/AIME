import { NextResponse } from "next/server";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { levelForPoints } from "@/lib/levels";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const { data: user, error: userError } = await db.from("users").select("*").eq("id", s.userId).maybeSingle();
    if (userError) throw userError;
    if (!user) return jsonError(404, "not_found", "User not found");
    const { data: ledger, error: ledgerError } = await db.from("points_ledger").select("*").eq("user_id", s.userId).order("created_at", { ascending: false }).limit(50);
    const { data: checkin, error: checkinError } = await db.from("checkins").select("*").eq("user_id", s.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (ledgerError) throw ledgerError;
    if (checkinError) throw checkinError;
    return NextResponse.json({ ok: true, user, level: levelForPoints(user.points_balance ?? 0), ledger: ledger ?? [], lastCheckin: checkin ?? null });
  } catch (e) { return handleAuthError(e); }
}
