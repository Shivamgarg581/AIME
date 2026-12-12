import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`redeem:${s.userId}`, 10, 60_000).allowed) return NextResponse.json({ ok: false, code: "rate_limited" }, { status: 429 });
    const { code } = z.object({ code: z.string().min(4).max(64) }).parse(await req.json());
    const db = requireDb();
    const { data, error } = await db.rpc("redeem_code", { p_user_id: s.userId, p_code: code.trim().toUpperCase() });
    if (error) throw error;
    return NextResponse.json({ ok: true, result: data });
  } catch (e) { return handleAuthError(e); }
}
