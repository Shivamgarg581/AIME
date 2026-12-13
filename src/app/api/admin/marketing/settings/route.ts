import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";

/** Emergency stop: when ON, scheduling/publishing transitions are blocked. */
export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const { data, error } = await db.from("marketing_settings")
      .select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ ok: true, emergencyStop: Boolean(data?.emergency_stop) });
  } catch (e) { return handleAuthError(e); }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = z.object({ emergencyStop: z.boolean() }).parse(await req.json());
    const { data, error } = await db.from("marketing_settings").upsert({
      id: 1, emergency_stop: body.emergencyStop,
      updated_by: admin.userId, updated_at: new Date().toISOString(),
    }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "marketing.emergency_stop", "marketing_settings", "1",
      { emergencyStop: body.emergencyStop });
    return NextResponse.json({ ok: true, emergencyStop: Boolean(data.emergency_stop) });
  } catch (e) { return handleAuthError(e); }
}
