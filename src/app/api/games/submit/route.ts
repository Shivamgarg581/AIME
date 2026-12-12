import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { validateGameScore } from "@/lib/games";
import { gameScoreSubmitSchema } from "@/lib/validation";
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = gameScoreSubmitSchema.parse(await req.json());
    if (!body.sessionId) return jsonError(400, "session_required", "Start a server game session first");
    // Server-side caps: never trust the raw client score for points.
    const verdict = validateGameScore(body.gameId, body.score, body.durationMs);
    if (!verdict.ok) return jsonError(422, "invalid_score", verdict.reason ?? "Score rejected");
    const { data, error } = await db.rpc("submit_game_score", {
      p_session_id: body.sessionId, p_user_id: s.userId,
      p_score: verdict.cappedScore, p_duration_seconds: Math.round(body.durationMs / 1000),
    });
    if (error) throw error;
    return NextResponse.json({ ok: true, points: data?.points_awarded ?? 0, cappedScore: verdict.cappedScore, result: data });
  } catch (e) { return handleAuthError(e); }
}
