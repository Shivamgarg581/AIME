import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { scheduleCreateSchema } from "@/lib/marketing";
export const dynamic = "force-dynamic";

/** Content calendar entries (one row per scheduled post). */
export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const { data, error } = await db.from("content_schedule").select("*")
      .order("scheduled_for", { ascending: true }).limit(200);
    if (error) throw error;
    return NextResponse.json({ ok: true, schedule: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = scheduleCreateSchema.parse(await req.json());
    const { data: settings } = await db.from("marketing_settings")
      .select("emergency_stop").eq("id", 1).maybeSingle();
    if (settings?.emergency_stop)
      return NextResponse.json(
        { ok: false, code: "emergency_stop", message: "Emergency stop is ON. Scheduling is halted." },
        { status: 423 },
      );
    const { data: draft, error: draftError } = await db.from("content_drafts")
      .select("id, platform, status").eq("id", body.draftId).single();
    if (draftError) throw draftError;
    if (!["approved", "scheduled"].includes(draft.status))
      return NextResponse.json(
        { ok: false, code: "not_approved", message: "Only approved drafts can be scheduled. Approve it first." },
        { status: 400 },
      );
    const { data, error } = await db.from("content_schedule").insert({
      draft_id: body.draftId, platform: draft.platform,
      scheduled_for: body.scheduledFor, status: "pending",
    }).select("*").single();
    if (error) throw error;
    await db.from("content_drafts").update({
      status: "scheduled", scheduled_for: body.scheduledFor, updated_at: new Date().toISOString(),
    }).eq("id", body.draftId);
    await audit(admin.userId, "marketing.schedule.create", "content_schedule", data.id,
      { draftId: body.draftId, scheduledFor: body.scheduledFor });
    return NextResponse.json({ ok: true, schedule: data });
  } catch (e) { return handleAuthError(e); }
}

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "done", "cancelled"]).optional(),
  scheduledFor: z.string().datetime().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = patchSchema.parse(await req.json());
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.status !== undefined) patch.status = body.status;
    if (body.scheduledFor !== undefined) patch.scheduled_for = body.scheduledFor;
    const { data, error } = await db.from("content_schedule").update(patch)
      .eq("id", body.id).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "marketing.schedule.update", "content_schedule", body.id, patch);
    return NextResponse.json({ ok: true, schedule: data });
  } catch (e) { return handleAuthError(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ ok: false, code: "missing_id" }, { status: 400 });
    const { error } = await db.from("content_schedule").delete().eq("id", id);
    if (error) throw error;
    await audit(admin.userId, "marketing.schedule.delete", "content_schedule", id, {});
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
