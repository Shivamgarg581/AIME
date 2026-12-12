import { NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
/** Real per-game stats for the signed-in user + Cyber Runner cup rank. */
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const startOfDay = new Date(); startOfDay.setUTCHours(0, 0, 0, 0);
    const [{ data: mine }, { data: runnerScores }] = await Promise.all([
      db.from("game_scores").select("game_id,score,points_awarded,created_at")
        .eq("user_id", s.userId).eq("is_valid", true).order("created_at", { ascending: false }).limit(1000),
      db.from("game_scores").select("user_id,score")
        .eq("game_id", "maze-runner").eq("is_valid", true).order("score", { ascending: false }).limit(1000),
    ]);
    const games: Record<string, { best: number; plays: number; playsToday: number; pointsEarned: number }> = {};
    for (const r of mine ?? []) {
      const g = (games[r.game_id] ??= { best: 0, plays: 0, playsToday: 0, pointsEarned: 0 });
      g.best = Math.max(g.best, Number(r.score) || 0);
      g.plays += 1;
      g.pointsEarned += Number(r.points_awarded) || 0;
      if (new Date(r.created_at) >= startOfDay) g.playsToday += 1;
    }
    // Cup rank: rank by each player's best Cyber Runner score.
    const bestByUser = new Map<string, number>();
    for (const r of runnerScores ?? [])
      bestByUser.set(r.user_id, Math.max(bestByUser.get(r.user_id) ?? 0, Number(r.score) || 0));
    const myBest = bestByUser.get(s.userId);
    const cupRank = myBest === undefined ? null
      : [...bestByUser.values()].filter((v) => v > myBest).length + 1;
    return NextResponse.json({ ok: true, games, cupRank, cupPlayers: bestByUser.size,
      note: "Real verified scores only; empty until you play." });
  } catch (e) { return handleAuthError(e); }
}
