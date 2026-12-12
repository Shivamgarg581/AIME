import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { evaluateAchievements } from "@/lib/levels";
export const dynamic = "force-dynamic";
/** Real profile/referral stats: referrals, rank, streak, achievements. */
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: user }, { data: referrals }, { count: gamesPlayed }, { data: checkins },
      { data: wallet }, { data: taskDone }] = await Promise.all([
      db.from("users").select("points_balance").eq("id", s.userId).maybeSingle(),
      db.from("referrals").select("status,reward_points,created_at").eq("referrer_id", s.userId).limit(1000),
      db.from("game_scores").select("id", { count: "exact", head: true }).eq("user_id", s.userId).eq("is_valid", true),
      db.from("checkins").select("streak_day,checkin_date").eq("user_id", s.userId)
        .order("checkin_date", { ascending: false }).limit(1),
      db.from("wallet_addresses").select("ownership_verified").eq("user_id", s.userId)
        .eq("ownership_verified", true).limit(1).maybeSingle(),
      db.from("task_completions").select("id").eq("user_id", s.userId).limit(1000),
    ]);
    const points = user?.points_balance ?? 0;
    const { count: ahead } = await db.from("users").select("id", { count: "exact", head: true })
      .eq("status", "active").gt("points_balance", points);
    const refs = referrals ?? [];
    const qualified = refs.filter((r: any) => r.status === "verified");
    const streakDays = checkins?.[0]?.streak_day ?? 0;
    const achievements = evaluateAchievements({
      totalPoints: points, tasksCompleted: (taskDone ?? []).length,
      gamesPlayed: gamesPlayed ?? 0, referralsQualified: qualified.length,
      checkins: streakDays > 0 ? streakDays : 0, streakDays,
      walletConnected: !!wallet,
    });
    return NextResponse.json({ ok: true,
      globalRank: points > 0 ? (ahead ?? 0) + 1 : null,
      referrals: { invited: refs.length, verified: qualified.length,
        earnedPoints: qualified.reduce((a: number, r: any) => a + (Number(r.reward_points) || 0), 0) },
      streakDays, gamesPlayed: gamesPlayed ?? 0, walletVerified: !!wallet,
      achievements: achievements.map((a) => ({ id: a.achievement.id, name: a.achievement.name,
        description: a.achievement.description, unlocked: a.unlocked,
        progress: a.progress, threshold: a.threshold })),
      achievementsUnlocked: achievements.filter((a) => a.unlocked).length });
  } catch (e) { return handleAuthError(e); }
}
