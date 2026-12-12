import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { GAME_CATALOG } from "@/lib/games";
import { checkRateLimit } from "@/lib/rate-limit";
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`game:${s.userId}`, 60, 60_000).allowed) return jsonError(429, "rate_limited", "Slow down");
    const { gameId } = z.object({ gameId: z.string() }).parse(await req.json());
    if (!GAME_CATALOG.some((g) => g.id === gameId)) return jsonError(404, "unknown_game", "Unknown game");
    const db = requireDb();
    const { data, error } = await db.rpc("create_game_session", { p_user_id: s.userId, p_game_id: gameId });
    if (error) throw error;
    return NextResponse.json({ ok: true, session: data });
  } catch (e) { return handleAuthError(e); }
}
