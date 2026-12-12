import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const { data } = await db.from("notifications").select("id,type,title,body,data,read_at,created_at")
      .eq("user_id", s.userId).order("created_at", { ascending: false }).limit(50);
    const notifications = data ?? [];
    return NextResponse.json({ ok: true, notifications,
      unread: notifications.filter((n: any) => !n.read_at).length });
  } catch (e) { return handleAuthError(e); }
}
/** Mark one notification (by id) or all ({all:true}) as read. */
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).parse(await req.json());
    let q = db.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("user_id", s.userId).is("read_at", null);
    if (!body.all && body.id) q = q.eq("id", body.id);
    const { error } = await q;
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
