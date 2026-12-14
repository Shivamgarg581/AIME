import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { normalizeChatId, verifyChatMembership } from "@/lib/telegram-membership";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: tasks }, { data: categories }, { data: completions },
      { data: submissions }, { data: checkins }, { data: user },
      { data: checkinSetting }, { data: seasonRows }] = await Promise.all([
      db.from("tasks").select("*").eq("status", "active").order("sort_order"),
      db.from("task_categories").select("*").eq("is_active", true).order("sort_order"),
      db.from("task_completions").select("task_id,period_key,points_awarded,completed_at").eq("user_id", s.userId),
      db.from("task_submissions").select("id,task_id,status,review_note,created_at,reviewed_at")
        .eq("user_id", s.userId).order("created_at", { ascending: false }),
      db.from("checkins").select("checkin_date,streak_day,points_awarded")
        .eq("user_id", s.userId).order("checkin_date", { ascending: false }).limit(40),
      db.from("users").select("points_balance,pending_points").eq("id", s.userId).maybeSingle(),
      db.from("settings").select("value").eq("key", "checkin_rewards").maybeSingle(),
      db.from("seasons").select("slug,name,status").in("status", ["active", "planned"])
        .order("created_at", { ascending: false }).limit(1),
    ]);
    const catById = new Map((categories ?? []).map((c: any) => [c.id, c]));
    const nowMs = Date.now();
    const safe = (tasks ?? [])
      .filter((t: any) => (!t.starts_at || Date.parse(t.starts_at) <= nowMs) && (!t.ends_at || Date.parse(t.ends_at) > nowMs))
      .map((t: any) => {
      const cfg = { ...(t.config ?? {}) }; delete cfg.answers; delete cfg.correctIndex; delete cfg.verificationCode;
      const cat = catById.get(t.category_id);
      return { id: t.id, slug: t.slug, title: t.title, description: t.description, type: t.task_type,
        category_slug: cat?.slug ?? t.task_type, category_name: cat?.name ?? null, category_icon: cat?.icon ?? null,
        points: t.points_reward, requires_proof: Boolean(t.requires_proof),
        verification: t.verification_mode === "manual" ? "review" : t.verification_mode,
        period: t.frequency, url: t.external_url, estimated_minutes: cfg.estimatedMinutes ?? null,
        sponsor: cfg.sponsor ?? null, config: cfg };
    });
    return NextResponse.json({ ok: true, tasks: safe, categories: categories ?? [],
      completions: completions ?? [], submissions: submissions ?? [], checkins: checkins ?? [],
      user: user ?? { points_balance: 0, pending_points: 0 },
      checkinRewards: checkinSetting?.value ?? { base_points: 10, streak_bonus_per_day: 2, max_streak_bonus: 20 },
      season: seasonRows?.[0] ?? null });
  } catch (e) { return handleAuthError(e); }
}
const completeSchema = z.object({ taskId: z.string().uuid(), answers: z.array(z.number().int()).optional(), submission: z.string().max(4000).optional() });
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = completeSchema.parse(await req.json());
    const { data: task } = await db.from("tasks").select("*").eq("id", body.taskId).eq("status", "active").maybeSingle();
    if (!task) return jsonError(404, "not_found", "Task not found or inactive");
    const nowCheck = Date.now();
    if ((task.starts_at && Date.parse(task.starts_at) > nowCheck) || (task.ends_at && Date.parse(task.ends_at) <= nowCheck))
      return jsonError(410, "task_expired", "This task is not available right now");
    // Activity-verified daily tasks: never trust a click alone.
    const todayUtc = new Date().toISOString().slice(0, 10);
    if (task.config?.requiresGameToday) {
      const { data: played } = await db.from("game_sessions").select("id")
        .eq("user_id", s.userId).eq("status", "submitted")
        .gte("submitted_at", `${todayUtc}T00:00:00Z`).limit(1);
      if (!played?.length) return jsonError(403, "not_played", "Play any game first, then claim this task");
    }
    if (task.config?.requiresCheckinToday) {
      const { data: checked } = await db.from("checkins").select("id")
        .eq("user_id", s.userId).eq("checkin_date", todayUtc).limit(1);
      if (!checked?.length) return jsonError(403, "not_checked_in", "Complete today's check-in first, then claim this task");
    }
    if (task.task_type === "quiz" && Array.isArray(task.config?.answers)) {
      const correct = task.config.answers as number[];
      if (!body.answers || body.answers.length !== correct.length)
        return jsonError(400, "invalid_answers", "Answer every question");
      const score = body.answers.filter((a, i) => a === correct[i]).length;
      if (score < Math.ceil(correct.length * 0.6))
        return NextResponse.json({ ok: false, code: "quiz_failed", message: `Score ${score}/${correct.length} — need 60% to earn. Try again.`, score }, { status: 422 });
    }
    // Telegram join tasks: verify real membership via getChatMember instead
    // of trusting a click/proof. Configured by task.config.telegramChat
    // (e.g. "@aime_announcements"); bot must be admin of that chat.
    const chatId = normalizeChatId(task.config?.telegramChat ?? task.config?.telegramChatId ?? task.config?.channelUsername);
    if (chatId) {
      const membership = await verifyChatMembership(chatId, s.telegramId);
      if (!membership.ok && membership.reason === "not_member")
        return jsonError(403, "not_member", `Join ${chatId} first, then claim this task`);
      if (!membership.ok)
        return jsonError(502, "verification_unavailable", "Could not verify Telegram membership right now — try again shortly");
      // Verified member: fall through to automatic completion below.
    } else if (task.verification_mode === "manual" || task.requires_proof) {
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
