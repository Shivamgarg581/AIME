import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, audit, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin(); const db = requireDb();
    const { data, error } = await db.from("advertiser_campaigns")
      .select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const rows = data ?? [];
    const taskIds = rows.map((c: any) => c.task_id).filter(Boolean);
    const completions = new Map<string, number>();
    if (taskIds.length) {
      const { data: done } = await db.from("task_completions").select("task_id").in("task_id", taskIds);
      for (const d of done ?? []) completions.set(d.task_id, (completions.get(d.task_id) ?? 0) + 1);
    }
    return NextResponse.json({ ok: true, campaigns: rows.map((c: any) => ({
      ...c, verified_completions: c.task_id ? completions.get(c.task_id) ?? 0 : 0 })) });
  } catch (e) { return handleAuthError(e); }
}

const patchSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve", "reject", "pause", "resume", "complete", "set_spend"]),
  note: z.string().trim().max(500).optional(),
  spendMinor: z.number().int().min(0).optional(),
});

/** Approve = create the sponsored task users actually see, then activate. */
export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin(); const db = requireDb();
    const body = patchSchema.parse(await req.json());
    const { data: campaign, error: loadErr } = await db.from("advertiser_campaigns")
      .select("*").eq("id", body.id).maybeSingle();
    if (loadErr) throw loadErr;
    if (!campaign) return jsonError(404, "not_found", "Campaign not found");

    if (body.action === "approve") {
      let taskId = campaign.task_id as string | null;
      if (!taskId) {
        const slug = campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "").slice(0, 60) + "-" + Date.now().toString(36);
        const { data: cat } = await db.from("task_categories").select("id").eq("slug", "community").maybeSingle();
        const { data: task, error } = await db.from("tasks").insert({
          slug, category_id: cat?.id ?? null, title: campaign.name,
          description: campaign.description || `Sponsored task by ${campaign.company_name || "an AIME partner"}. Complete it and submit proof for review.`,
          task_type: "custom", points_reward: campaign.points_reward,
          external_url: campaign.destination_url, verification_mode: "manual",
          requires_proof: true, frequency: "once", status: "active",
          config: { sponsor: campaign.company_name || campaign.name, campaignId: campaign.id,
            totalCompletionsCap: campaign.completions_cap ?? null },
        }).select("id").single();
        if (error) throw error;
        taskId = task.id;
      } else {
        await db.from("tasks").update({ status: "active" }).eq("id", taskId);
      }
      const { data, error } = await db.from("advertiser_campaigns").update({
        status: "active", task_id: taskId, review_note: body.note ?? null,
        reviewed_by: admin.userId, reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", body.id).select("*").single();
      if (error) throw error;
      await audit(admin.userId, "campaign.approve", "advertiser_campaigns", body.id, { taskId });
      return NextResponse.json({ ok: true, campaign: data });
    }

    const statusByAction: Record<string, string> = {
      reject: "rejected", pause: "paused", resume: "active", complete: "completed" };
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.action === "set_spend") {
      if (body.spendMinor === undefined) return jsonError(400, "spend_required", "spendMinor is required");
      patch.spend_minor = body.spendMinor;
    } else {
      patch.status = statusByAction[body.action];
      patch.review_note = body.note ?? campaign.review_note;
      patch.reviewed_by = admin.userId;
      patch.reviewed_at = new Date().toISOString();
      // Pausing/completing/rejecting a campaign also takes its task offline.
      if (campaign.task_id && body.action !== "resume")
        await db.from("tasks").update({ status: "paused" }).eq("id", campaign.task_id);
      if (campaign.task_id && body.action === "resume")
        await db.from("tasks").update({ status: "active" }).eq("id", campaign.task_id);
    }
    const { data, error } = await db.from("advertiser_campaigns")
      .update(patch).eq("id", body.id).select("*").single();
    if (error) throw error;
    await audit(admin.userId, `campaign.${body.action}`, "advertiser_campaigns", body.id, patch);
    return NextResponse.json({ ok: true, campaign: data });
  } catch (e) { return handleAuthError(e); }
}
