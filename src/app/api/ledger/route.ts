import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { levelForPoints } from "@/lib/levels";
import { rankForPoints, RANK_TIERS } from "@/lib/ranks";

export const dynamic = "force-dynamic";

/**
 * Real points ledger + ranks + earnings analytics aggregates for the
 * designer Points Ledger & Ranks / Earnings Analytics / Earn Hub history
 * screens. Everything is derived from points_ledger (source of truth),
 * task_submissions (pending/rejected reviews that may not have a ledger
 * row yet), checkins, referrals and game_scores. Zero-state when the user
 * has no activity — nothing is simulated.
 *
 * Query: ?status=all|verified|pending|rejected|adjustment
 *        &range=all|today|7d|30d &q=<search> &limit=<=200 &offset=
 */
const DAY = 86400000;

function refFor(id: string) {
  return `TXN-AIME-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export async function GET(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") ?? "all";
    const range = sp.get("range") ?? "all";
    const q = (sp.get("q") ?? "").toLowerCase().trim();
    const limit = Math.min(200, Math.max(1, Number(sp.get("limit") ?? 100) || 100));
    const offset = Math.max(0, Number(sp.get("offset") ?? 0) || 0);

    const { data: user } = await db.from("users")
      .select("id,username,first_name,points_balance,pending_points,created_at")
      .eq("id", s.userId).maybeSingle();
    if (!user) return jsonError(404, "not_found", "User not found");

    const [
      { data: ledgerRows }, { data: submissions }, { data: checkins },
      { data: referrals }, { count: gamesPlayed }, { count: tasksCompleted },
      { data: seasonRows }, { count: higherRanked }, { data: unlocked },
    ] = await Promise.all([
      db.from("points_ledger").select("*").eq("user_id", s.userId)
        .order("created_at", { ascending: false }).limit(5000),
      db.from("task_submissions")
        .select("id,task_id,status,review_note,created_at,reviewed_at,tasks(title,points_reward)")
        .eq("user_id", s.userId).order("created_at", { ascending: false }).limit(200),
      db.from("checkins").select("checkin_date,streak_day,points_awarded")
        .eq("user_id", s.userId).order("checkin_date", { ascending: false }).limit(400),
      db.from("referrals").select("id,status").eq("referrer_id", s.userId),
      db.from("game_scores").select("id", { count: "exact", head: true }).eq("user_id", s.userId),
      db.from("task_completions").select("id", { count: "exact", head: true }).eq("user_id", s.userId),
      db.from("seasons").select("slug,name,status").in("status", ["active", "planned"])
        .order("created_at", { ascending: false }).limit(1),
      db.from("users").select("id", { count: "exact", head: true })
        .eq("status", "active").gt("points_balance", user.points_balance ?? 0),
      db.from("user_achievements").select("achievement_id,unlocked_at,achievements(slug,name)")
        .eq("user_id", s.userId),
    ]);

    const ledger = ledgerRows ?? [];
    const now = Date.now();
    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const verified = ledger.filter((l: any) => l.status === "verified");
    const sumSince = (ms: number) => verified
      .filter((l: any) => new Date(l.created_at).getTime() >= ms)
      .reduce((a: number, l: any) => a + Number(l.amount_points), 0);
    const lifetimeEarned = verified
      .filter((l: any) => Number(l.amount_points) > 0)
      .reduce((a: number, l: any) => a + Number(l.amount_points), 0);

    // Earnings by activity (positive verified credits grouped by source).
    const groupOf = (src: string) =>
      src === "ad" ? "ads" : src === "game" ? "games" : src === "referral" ? "referrals"
      : src === "task" ? "tasks" : src;
    const byActivity: Record<string, number> = {};
    for (const l of verified) {
      const amt = Number(l.amount_points);
      if (amt > 0) byActivity[groupOf(l.source_type)] = (byActivity[groupOf(l.source_type)] ?? 0) + amt;
    }

    // Daily series, last 30 days (oldest first), verified net per day.
    const daily: { date: string; points: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(startOfToday.getTime() - i * DAY);
      const key = d.toISOString().slice(0, 10);
      daily.push({ date: key, points: verified
        .filter((l: any) => String(l.created_at).slice(0, 10) === key)
        .reduce((a: number, l: any) => a + Number(l.amount_points), 0) });
    }
    // All-time weekly buckets (for the analytics "All" chart).
    const weekly: { date: string; points: number }[] = [];
    if (verified.length) {
      const first = Math.min(...verified.map((l: any) => new Date(l.created_at).getTime()));
      const weeks = Math.max(1, Math.ceil((now - first) / (7 * DAY)));
      for (let i = weeks - 1; i >= 0; i--) {
        const from = startOfToday.getTime() - (i + 1) * 7 * DAY + DAY;
        const to = from + 7 * DAY;
        weekly.push({ date: new Date(to - DAY).toISOString().slice(0, 10), points: verified
          .filter((l: any) => { const t = new Date(l.created_at).getTime(); return t >= from && t < to; })
          .reduce((a: number, l: any) => a + Number(l.amount_points), 0) });
      }
    }

    // Historical monthly reports (last 6 months with activity).
    const monthMap = new Map<string, { points: number; days: Set<string> }>();
    for (const l of verified) {
      const key = String(l.created_at).slice(0, 7);
      const m = monthMap.get(key) ?? { points: 0, days: new Set<string>() };
      m.points += Number(l.amount_points); m.days.add(String(l.created_at).slice(0, 10));
      monthMap.set(key, m);
    }
    const monthly = [...monthMap.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6)
      .map(([month, m]) => {
        const cumulative = verified
          .filter((l: any) => String(l.created_at).slice(0, 7) <= month && Number(l.amount_points) > 0)
          .reduce((a: number, l: any) => a + Number(l.amount_points), 0);
        return { month, points: m.points, activeDays: m.days.size, rankLabel: rankForPoints(cumulative).label };
      });

    // Normalized entries: ledger rows + pending/rejected submissions.
    const entries: any[] = ledger.map((l: any) => ({
      id: l.id, ref: refFor(l.id), title: l.reason, amount: Number(l.amount_points),
      status: l.status === "reversed" ? "rejected" : l.status,
      rawStatus: l.status, sourceType: l.source_type, sourceId: l.source_id,
      balanceAfter: Number(l.balance_after), createdAt: l.created_at,
      note: l.status === "pending" ? "Awaiting verification. Pending points are not yet eligible."
        : l.status === "reversed" ? "This entry was reversed. You may submit a support dispute below."
        : "Verified and credited to your balance.",
    }));
    const pendingLedgerSources = new Set(ledger
      .filter((l: any) => l.status === "pending").map((l: any) => String(l.source_id)));
    for (const sub of submissions ?? []) {
      if (sub.status === "approved") continue; // credit appears as a ledger row
      if (sub.status === "pending" && pendingLedgerSources.has(String(sub.task_id))) continue;
      const task = (sub as any).tasks ?? {};
      entries.push({
        id: sub.id, ref: refFor(sub.id), title: task.title ?? "Task submission",
        amount: sub.status === "pending" ? Number(task.points_reward ?? 0) : 0,
        status: sub.status === "pending" ? "pending" : "rejected",
        rawStatus: sub.status, sourceType: "task", sourceId: sub.task_id,
        balanceAfter: null, createdAt: sub.created_at,
        note: sub.review_note ?? (sub.status === "pending"
          ? "Pending review. Points credit only after approval."
          : "Submission rejected. You may submit a support dispute below."),
      });
    }
    entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const rangeMs = range === "today" ? startOfToday.getTime()
      : range === "7d" ? now - 7 * DAY : range === "30d" ? now - 30 * DAY : 0;
    const filtered = entries.filter((e) => {
      if (rangeMs && new Date(e.createdAt).getTime() < rangeMs) return false;
      if (status === "adjustment") {
        if (!["admin", "reversal"].includes(e.sourceType)) return false;
      } else if (status !== "all" && e.status !== status) return false;
      if (q && !`${e.title} ${e.ref} ${e.sourceType} ${e.status}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const todayKey = new Date().toISOString().slice(0, 10);
    const yesterdayKey = new Date(now - DAY).toISOString().slice(0, 10);
    const latestCheckin = (checkins ?? [])[0] ?? null;
    const currentStreak = latestCheckin &&
      (latestCheckin.checkin_date === todayKey || latestCheckin.checkin_date === yesterdayKey)
      ? latestCheckin.streak_day : 0;
    const balance = Number(user.points_balance ?? 0);

    return NextResponse.json({
      ok: true,
      user: { username: user.username, firstName: (user as any).first_name ?? null, createdAt: user.created_at },
      balance, pending: Number(user.pending_points ?? 0), lifetimeEarned,
      summary: {
        today: sumSince(startOfToday.getTime()),
        last7Days: sumSince(now - 7 * DAY),
        last30Days: sumSince(now - 30 * DAY),
      },
      rank: rankForPoints(balance), rankTiers: RANK_TIERS,
      leaderboardPosition: balance > 0 ? (higherRanked ?? 0) + 1 : null,
      level: levelForPoints(balance),
      season: seasonRows?.[0] ?? null,
      stats: {
        currentStreak,
        maxStreak: Math.max(0, ...(checkins ?? []).map((c: any) => c.streak_day)),
        checkins: (checkins ?? []).length,
        referralsVerified: (referrals ?? []).filter((r: any) => r.status === "verified").length,
        referralsTotal: (referrals ?? []).length,
        gamesPlayed: gamesPlayed ?? 0,
        tasksCompleted: tasksCompleted ?? 0,
        activeDays30: daily.filter((d) => d.points !== 0).length,
        avgDaily30: Math.round(sumSince(now - 30 * DAY) / 30),
      },
      achievementsUnlocked: (unlocked ?? []).map((u: any) => ({
        slug: u.achievements?.slug ?? null, name: u.achievements?.name ?? null, unlockedAt: u.unlocked_at,
      })),
      byActivity, daily, weekly, monthly,
      entries: filtered.slice(offset, offset + limit),
      totalEntries: filtered.length,
    });
  } catch (e) { return handleAuthError(e); }
}
