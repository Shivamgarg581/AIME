import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { taskCreateSchema } from "@/lib/validation";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await requireAdmin(); const db = requireDb();
    const [{ data: tasks }, { data: categories }, { data: submissions }, { data: completions }] = await Promise.all([
      db.from("tasks").select("*").order("sort_order"), db.from("task_categories").select("*").order("sort_order"),
      db.from("task_submissions").select("*").eq("status", "pending").order("created_at"),
      db.from("task_completions").select("task_id").limit(10000)]);
    const completionCounts = new Map<string, number>();
    for (const c of completions ?? []) completionCounts.set(c.task_id, (completionCounts.get(c.task_id) ?? 0) + 1);
    const catName = new Map((categories ?? []).map((c: any) => [c.id, c.name]));
    return NextResponse.json({ ok: true,
      tasks: (tasks ?? []).map((t: any) => ({ ...t, completions: completionCounts.get(t.id) ?? 0,
        category_name: catName.get(t.category_id) ?? t.task_type })),
      categories: categories ?? [], pendingSubmissions: submissions ?? [] });
  } catch (e) { return handleAuthError(e); }
}
export async function POST(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = taskCreateSchema.parse(await req.json());
    const slug = body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) + "-" + Date.now().toString(36);
    const typeMap: Record<string, string> = { social: "social", video: "custom", survey: "survey", app: "custom", community: "community", education: "lesson", other: "custom" };
    const slugMap: Record<string, string> = { social: "community", video: "engagement", survey: "surveys",
      app: "engagement", community: "community", education: "learning", other: "engagement" };
    const { data: cat } = await db.from("task_categories").select("id")
      .eq("slug", slugMap[body.category] ?? body.category).maybeSingle();
    const { data, error } = await db.from("tasks").insert({ slug, category_id: cat?.id ?? null, title: body.title, description: body.description, task_type: typeMap[body.category] ?? "custom", points_reward: body.pointsReward, external_url: body.url ?? null, verification_mode: body.verificationType === "manual" ? "manual" : body.verificationType === "api" ? "external" : "auto", requires_proof: body.verificationType === "manual", frequency: body.dailyLimitPerUser > 1 ? "daily" : "once", starts_at: body.startsAt ?? null, ends_at: body.endsAt ?? null, status: body.isActive ? "active" : "draft", config: { dailyLimitPerUser: body.dailyLimitPerUser, totalCompletionsCap: body.totalCompletionsCap ?? null, ...(body.verificationCode ? { verificationCode: body.verificationCode } : {}) } }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "task.create", "tasks", data.id, { title: body.title });
    return NextResponse.json({ ok: true, task: data });
  } catch (e) { return handleAuthError(e); }
}
export async function PATCH(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = await req.json();
    if (body.action === "review_submission") {
      const { data, error } = await db.rpc("review_task_submission", { p_submission_id: body.submissionId, p_approve: Boolean(body.approve), p_reviewer_id: admin.userId });
      if (error) throw error;
      await audit(admin.userId, "submission.review", "task_submissions", body.submissionId, { approve: body.approve });
      return NextResponse.json({ ok: true, result: data });
    }
    const { id } = body;
    const allowed = ["title", "description", "points_reward", "status", "external_url",
      "verification_mode", "frequency", "sort_order", "starts_at", "ends_at"] as const;
    const patch: Record<string, unknown> = {};
    for (const k of allowed) if (body[k] !== undefined) patch[k] = body[k];
    if (!id || !Object.keys(patch).length)
      return NextResponse.json({ ok: false, code: "bad_patch" }, { status: 400 });
    const { data, error } = await db.from("tasks").update(patch).eq("id", id).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "task.update", "tasks", id, patch);
    return NextResponse.json({ ok: true, task: data });
  } catch (e) { return handleAuthError(e); }
}
