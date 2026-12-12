import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    requireSession(); const db = requireDb();
    const { data } = await db.from("users").select("id,username,first_name,points_balance")
      .eq("status", "active").gt("points_balance", 0).order("points_balance", { ascending: false }).limit(100);
    return NextResponse.json({ ok: true, leaders: data ?? [], note: "Real verified points only; empty until real users earn." });
  } catch (e) { return handleAuthError(e); }
}
