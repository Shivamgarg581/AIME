import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: tasks }, { data: categories }, { data: completions }] = await Promise.all([
      db.from("tasks").select("*").eq("status", "active").order("sort_order"),
      db.from("task_categories").select("*").eq("is_active", true).order("sort_order"),
      db.from("task_completions").select("task_id,period_key,completed_at").eq("user_id", s.userId),
    ]);
    const catSlug = new Map((categories ?? []).map((c: any) => [c.id, c.slug]));
    const safe = (tasks ?? []).map((t: any) => {
      const cfg = { ...(t.config ?? {}) }; delete cfg.answers; delete cfg.correctIndex; delete cfg.verificationCode;
      return { id: t.id, slug: t.slug, title: t.title, description: t.description, type: t.task_type,
        category_slug: catSlug.get(t.category_id) ?? t.task_type, points: t.points_reward,
        verification: t.verification_mode === "manual" ? "review" : t.verification_mode,
        period: t.frequency, url: t.external_url, estimated_minutes: cfg.estimatedMinutes ?? null,
        sponsor: cfg.sponsor ?? null, config: cfg };
    });
    return NextResponse.json({ ok: true, tasks: safe, categories: categories ?? [], completions: completions ?? [] });
  } catch (e) { return handleAuthError(e); }
}
const completeSchema = z.object({ taskId: z.string().uuid(), answers: z.array(z.number().int()).optional(), submission: z.string().max(4000).optional() });
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = completeSchema.parse(await req.json());
    const { data: task } = await db.from("tasks").select("*").eq("id", body.taskId).eq("status", "active").maybeSingle();
    if (!task) return jsonError(404, "not_found", "Task not found or inactive");
    if (task.task_type === "quiz" && Array.isArray(task.config?.answers)) {
      const correct = task.config.answers as number[];
      if (!body.answers || body.answers.length !== correct.length)
        return jsonError(400, "invalid_answers", "Answer every question");
      const score = body.answers.filter((a, i) => a === correct[i]).length;
      if (score < Math.ceil(correct.length * 0.6))
        return NextResponse.json({ ok: false, code: "quiz_failed", message: `Score ${score}/${correct.length} — need 60% to earn. Try again.`, score }, { status: 422 });
    }
    if (task.verification_mode === "manual" || task.requires_proof) {
      const { data, error } = await db.from("task_submissions")
        .insert({ user_id: s.userId, task_id: task.id, proof: { text: body.submission ?? "" }, status: "pending" })
        .select("*").single();
      if (error) throw error;
      return NextResponse.json({ ok: true, status: "under_verification", submission: data });
    }
    const now = new Date();
    const periodKey = task.frequency === "daily" ? now.toISOString().slice(0, 10)
      : task.frequency === "weekly" ? `${now.getUTCFullYear()}-W${String(Math.ceil(((now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)).padStart(2, "0")}`
      : task.frequency === "seasonal" ? "season" : "once";
    const { data, error } = await db.rpc("complete_task", { p_user_id: s.userId, p_task_id: task.id, p_period_key: periodKey });
    if (error) throw error;
    return NextResponse.json({ ok: true, result: data });
  } catch (e) { return handleAuthError(e); }
}
