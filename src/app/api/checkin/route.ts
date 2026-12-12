import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export async function POST() {
  try {
    const s = requireSession(); const db = requireDb();
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await db.rpc("claim_daily_checkin", { p_user_id: s.userId, p_date: today });
    if (error) throw error;
    return NextResponse.json({ ok: true, result: data });
  } catch (e) { return handleAuthError(e); }
}
