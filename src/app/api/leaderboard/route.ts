import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
type Leader = { id: string; username: string | null; first_name: string | null; points_balance: number };
/**
 * Leaderboards from real data only.
 * Default/global: verified points (original behaviour/shape preserved).
 * ?board=arcade: points awarded from valid game scores.
 * ?board=referrals: points earned from verified referrals.
 */
export async function GET(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const board = req.nextUrl.searchParams.get("board") ?? "global";
    const { data: me } = await db.from("users").select("id,username,first_name,points_balance")
      .eq("id", s.userId).maybeSingle();
    if (board === "arcade" || board === "referrals") {
      const totals = new Map<string, number>();
      if (board === "arcade") {
        const { data } = await db.from("game_scores").select("user_id,points_awarded")
          .eq("is_valid", true).gt("points_awarded", 0).limit(5000);
        for (const r of data ?? []) totals.set(r.user_id, (totals.get(r.user_id) ?? 0) + (Number(r.points_awarded) || 0));
      } else {
        const { data } = await db.from("referrals").select("referrer_id,reward_points")
          .eq("status", "verified").gt("reward_points", 0).limit(5000);
        for (const r of data ?? []) totals.set(r.referrer_id, (totals.get(r.referrer_id) ?? 0) + (Number(r.reward_points) || 0));
      }
      const ids = [...totals.keys()];
      const { data: users } = ids.length
        ? await db.from("users").select("id,username,first_name").in("id", ids).eq("status", "active")
        : { data: [] as any[] };
      const leaders: Leader[] = (users ?? [])
        .map((u: any) => ({ ...u, points_balance: totals.get(u.id) ?? 0 }))
        .filter((u: Leader) => u.points_balance > 0)
        .sort((a: Leader, b: Leader) => b.points_balance - a.points_balance).slice(0, 100);
      const myIdx = leaders.findIndex((u) => u.id === s.userId);
      return NextResponse.json({ ok: true, board, leaders,
        me: me ? { ...me, boardPoints: totals.get(s.userId) ?? 0 } : null,
        myRank: myIdx >= 0 ? myIdx + 1 : null,
        note: "Real verified activity only; empty until real users earn." });
    }
    const { data } = await db.from("users").select("id,username,first_name,points_balance")
      .eq("status", "active").gt("points_balance", 0).order("points_balance", { ascending: false }).limit(100);
    const leaders = data ?? [];
    const myIdx = leaders.findIndex((u: any) => u.id === s.userId);
    let myRank: number | null = myIdx >= 0 ? myIdx + 1 : null;
    if (myRank === null && me && (me.points_balance ?? 0) > 0) {
      const { count } = await db.from("users").select("id", { count: "exact", head: true })
        .eq("status", "active").gt("points_balance", me.points_balance);
      myRank = (count ?? 0) + 1;
    }
    return NextResponse.json({ ok: true, board: "global", leaders,
      me: me ? { ...me, boardPoints: me.points_balance ?? 0 } : null, myRank,
      note: "Real verified points only; empty until real users earn." });
  } catch (e) { return handleAuthError(e); }
}
