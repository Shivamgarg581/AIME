import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import {
  CONTENT_TOPICS, blockedByEmergencyStop, canTransition, containsBannedPhrase,
  draftCreateSchema, draftPatchSchema, generateDraft, type ContentTopic,
} from "@/lib/marketing";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const { data, error } = await db.from("content_drafts").select("*")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ ok: true, drafts: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = draftCreateSchema.parse(await req.json());
    let title = body.title;
    let text = body.body;
    let hashtags = body.hashtags ?? [];
    if (body.generate || !title || !text) {
      if (!(CONTENT_TOPICS as readonly string[]).includes(body.topic))
        return NextResponse.json(
          { ok: false, code: "bad_topic", message: `Topic must be one of: ${CONTENT_TOPICS.join(", ")}` },
          { status: 400 },
        );
      const gen = generateDraft(body.platform, body.topic as ContentTopic);
      title = title ?? gen.title;
      text = text ?? gen.body;
      if (hashtags.length === 0) hashtags = gen.hashtags;
    }
    const banned = containsBannedPhrase(`${title}\n${text}`);
    if (banned)
      return NextResponse.json(
        { ok: false, code: "banned_phrase", message: `Copy contains a banned promise phrase: "${banned}". AIME rewards come only from real settled revenue.` },
        { status: 400 },
      );
    const { data, error } = await db.from("content_drafts").insert({
      account_id: body.accountId ?? null,
      platform: body.platform,
      topic: body.topic,
      title, body: text, hashtags,
      status: "draft",
      created_by: admin.userId,
    }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "marketing.draft.create", "content_drafts", data.id,
      { platform: body.platform, topic: body.topic, generated: body.generate });
    return NextResponse.json({ ok: true, draft: data });
  } catch (e) { return handleAuthError(e); }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = draftPatchSchema.parse(await req.json());
    const { data: current, error: loadError } = await db.from("content_drafts")
      .select("*").eq("id", body.id).single();
    if (loadError) throw loadError;

    if (body.status && body.status !== current.status) {
      if (!canTransition(current.status, body.status))
        return NextResponse.json(
          { ok: false, code: "bad_transition", message: `Cannot move ${current.status} -> ${body.status}. Workflow: draft -> approved -> scheduled -> published.` },
          { status: 400 },
        );
      if (blockedByEmergencyStop(body.status)) {
        const { data: settings } = await db.from("marketing_settings")
          .select("emergency_stop").eq("id", 1).maybeSingle();
        if (settings?.emergency_stop)
          return NextResponse.json(
            { ok: false, code: "emergency_stop", message: "Emergency stop is ON. Scheduling/publishing is halted until the owner turns it off." },
            { status: 423 },
          );
      }
      if (body.status === "scheduled" && !body.scheduledFor && !current.scheduled_for)
        return NextResponse.json(
          { ok: false, code: "missing_schedule", message: "Pick a date/time to schedule this draft." },
          { status: 400 },
        );
    }
    const nextBody = body.body ?? current.body;
    const banned = containsBannedPhrase(`${body.title ?? current.title}\n${nextBody}`);
    if (banned)
      return NextResponse.json(
        { ok: false, code: "banned_phrase", message: `Copy contains a banned promise phrase: "${banned}".` },
        { status: 400 },
      );

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.status !== undefined) patch.status = body.status;
    if (body.title !== undefined) patch.title = body.title;
    if (body.body !== undefined) patch.body = body.body;
    if (body.hashtags !== undefined) patch.hashtags = body.hashtags;
    if (body.scheduledFor !== undefined) patch.scheduled_for = body.scheduledFor;
    if (body.publishedUrl !== undefined) patch.published_url = body.publishedUrl;
    if (body.status === "published") patch.published_at = new Date().toISOString();

    const { data, error } = await db.from("content_drafts").update(patch)
      .eq("id", body.id).select("*").single();
    if (error) throw error;

    // Keep the calendar in sync: scheduling creates/updates a schedule row;
    // publishing marks pending rows done.
    if (body.status === "scheduled") {
      await db.from("content_schedule").insert({
        draft_id: body.id, platform: current.platform,
        scheduled_for: body.scheduledFor ?? current.scheduled_for, status: "pending",
      });
    }
    if (body.status === "published") {
      await db.from("content_schedule").update({ status: "done", updated_at: new Date().toISOString() })
        .eq("draft_id", body.id).eq("status", "pending");
    }
    await audit(admin.userId, "marketing.draft.update", "content_drafts", body.id, patch);
    return NextResponse.json({ ok: true, draft: data });
  } catch (e) { return handleAuthError(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ ok: false, code: "missing_id" }, { status: 400 });
    const { error } = await db.from("content_drafts").delete().eq("id", id);
    if (error) throw error;
    await audit(admin.userId, "marketing.draft.delete", "content_drafts", id, {});
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
