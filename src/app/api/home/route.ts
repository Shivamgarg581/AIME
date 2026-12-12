import { NextResponse } from "next/server";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { levelForPoints } from "@/lib/levels";

export const dynamic = "force-dynamic";

/**
 * Home dashboard aggregate (designer home screen). Every number is real:
 * points/streak/level from the user + checkins, period earnings summed from
 * verified positive ledger credits, recommended tasks = first incomplete
 * active tasks, season/milestones/announcement/unread from their tables.
 * Empty database => honest zero-state, never mock stats.
 */
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
    const since30 = new Date(now.getTime() - 30 * 86400000).toISOString();

    const [userRes, ledgerRes, checkinsRes, settingsRes, tasksRes, completionsRes,
      seasonsRes, reserveRes, announcementsRes, unreadRes, walletRes, referralsRes, welcomeRes] =
      await Promise.all([
        db.from("users").select("*").eq("id", s.userId).maybeSingle(),
        db.from("points_ledger").select("amount_points,created_at,status")
          .eq("user_id", s.userId).eq("status", "verified").gt("amount_points", 0)
          .gte("created_at", since30).order("created_at", { ascending: false }).limit(1000),
        db.from("checkins").select("*").eq("user_id", s.userId)
          .order("checkin_date", { ascending: false }).limit(2),
        db.from("settings").select("key,value").in("key", ["checkin_rewards"]),
        db.from("tasks").select("*").eq("status", "active").order("sort_order").limit(25),
        db.from("task_completions").select("task_id,period_key,completed_at").eq("user_id", s.userId),
        db.from("seasons").select("*").in("status", ["active", "planned"])
          .order("created_at", { ascending: true }).limit(5),
        db.from("reward_reserves").select("balance_minor,currency")
          .order("updated_at", { ascending: false }).limit(1),
        db.from("announcements").select("*").eq("status", "published")
          .order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(5),
        db.from("notifications").select("id", { count: "exact", head: true })
          .eq("user_id", s.userId).is("read_at", null),
        db.from("wallet_addresses").select("id,ownership_verified").eq("user_id", s.userId),
        db.from("referrals").select("id,status").eq("referrer_id", s.userId).eq("status", "qualified"),
        db.from("points_ledger").select("id,amount_points")
          .eq("user_id", s.userId).eq("idempotency_key", `welcome:${s.userId}`).maybeSingle(),
      ]);

    const user = userRes.data;
    if (!user) return jsonError(404, "not_found", "User not found");

    // Period earnings from verified credits (UTC days, matching /api/checkin).
    const ledger = ledgerRes.data ?? [];
    const sumSince = (days: number) => {
      const from = new Date(now.getTime() - days * 86400000);
      return ledger.filter((l: any) => new Date(l.created_at) >= from)
        .reduce((a: number, l: any) => a + Number(l.amount_points || 0), 0);
    };
    const daySum = (d: string) => ledger
      .filter((l: any) => String(l.created_at).slice(0, 10) === d)
      .reduce((a: number, l: any) => a + Number(l.amount_points || 0), 0);
    const periods = {
      today: daySum(today), yesterday: daySum(yesterday),
      week: sumSince(7), month: sumSince(30),
      weekCredits: ledger.filter((l: any) => new Date(l.created_at) >= new Date(now.getTime() - 7 * 86400000)).length,
    };

    // Streak: alive only if the latest check-in is today or yesterday.
    const checkins = checkinsRes.data ?? [];
    const latest = checkins[0] ?? null;
    const checkedToday = latest?.checkin_date === today;
    const streak = latest && (checkedToday || latest.checkin_date === yesterday)
      ? Number(latest.streak_day || 0) : 0;
    const cfg = (settingsRes.data ?? []).find((r: any) => r.key === "checkin_rewards")?.value ?? {};
    const nextStreak = checkedToday ? streak : (latest?.checkin_date === yesterday ? streak + 1 : 1);
    const checkinReward = checkedToday
      ? Number(latest?.points_awarded || 0)
      : Number(cfg.base_points ?? 10) +
        Math.min((nextStreak - 1) * Number(cfg.streak_bonus_per_day ?? 2), Number(cfg.max_streak_bonus ?? 20));

    // Recommended: first two active tasks not completed in the current period.
    const periodKey = (frequency: string) => frequency === "daily" ? today
      : frequency === "weekly" ? `${now.getUTCFullYear()}-W${String(Math.ceil(((now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)).padStart(2, "0")}`
      : frequency === "seasonal" ? "season" : "once";
    const completions = completionsRes.data ?? [];
    const doneKeys = new Set(completions.map((c: any) => `${c.task_id}:${c.period_key}`));
    const recommended = (tasksRes.data ?? [])
      .filter((t: any) => !doneKeys.has(`${t.id}:${periodKey(t.frequency)}`))
      .slice(0, 2)
      .map((t: any) => {
        const c = { ...(t.config ?? {}) }; delete c.answers; delete c.correctIndex; delete c.verificationCode;
        return { id: t.id, slug: t.slug, title: t.title, description: t.description,
          type: t.task_type, points: t.points_reward,
          verification: t.verification_mode === "manual" ? "review" : t.verification_mode,
          estimated_minutes: c.estimatedMinutes ?? null, sponsor: c.sponsor ?? null };
      });

    const seasons = seasonsRes.data ?? [];
    const season = seasons.find((x: any) => x.status === "active") ?? seasons[0] ?? null;
    const reserve = reserveRes.data?.[0] ?? null;
    const announcement = (announcementsRes.data ?? [])
      .find((a: any) => !a.expires_at || new Date(a.expires_at) > now) ?? null;

    const milestones = [
      { id: "points", done: Number(user.points_balance || 0) > 0 },
      { id: "checkin", done: checkins.length > 0 },
      { id: "task", done: completions.length > 0 },
      { id: "wallet", done: (walletRes.data ?? []).some((w: any) => w.ownership_verified) },
      { id: "referral", done: (referralsRes.data ?? []).length > 0 },
    ];

    return NextResponse.json({
      ok: true,
      user: { id: user.id, telegram_id: user.telegram_id, username: user.username,
        first_name: user.first_name ?? null, language: user.language ?? "en",
        points_balance: user.points_balance ?? 0, pending_points: user.pending_points ?? 0,
        referral_code: user.referral_code },
      level: levelForPoints(user.points_balance ?? 0),
      periods, streak, checkedToday, checkinReward,
      recommended,
      season: season ? { name: season.name, slug: season.slug, status: season.status } : null,
      reserveActive: Number(reserve?.balance_minor || 0) > 0,
      milestones: { done: milestones.filter((m) => m.done).length, total: milestones.length, items: milestones },
      announcement: announcement ? { id: announcement.id, title: announcement.title, body: announcement.body } : null,
      unreadNotifications: unreadRes.count ?? 0,
      welcomeClaimed: Boolean(welcomeRes.data),
    });
  } catch (e) { return handleAuthError(e); }
}
