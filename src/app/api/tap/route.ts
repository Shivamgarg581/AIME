import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { TAP, regeneratedEnergy } from "@/lib/tap";
export const dynamic = "force-dynamic";

/**
 * Tap & Earn. GET returns server state (energy regenerated server-side);
 * POST submits a tap batch to the submit_taps RPC, which enforces energy,
 * rate anti-bot, daily caps and credits points idempotently. The client
 * count is never trusted for points.
 */
function migrationMissing(error: any) {
  return /tap_state|tap_batches|submit_taps|does not exist|schema cache/i.test(
    String(error?.message ?? error ?? ""),
  );
}

export async function GET() {
  try {
    const s = requireSession();
    const db = requireDb();
    const [{ data: state, error }, { data: user }] = await Promise.all([
      db.from("tap_state").select("*").eq("user_id", s.userId).maybeSingle(),
      db.from("users").select("points_balance").eq("id", s.userId).maybeSingle(),
    ]);
    if (error && migrationMissing(error))
      return jsonError(503, "migration_required", "Tap & Earn needs migration 0009 applied.");
    if (error) throw error;
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = state?.day === today;
    return NextResponse.json({
      ok: true,
      rules: TAP,
      energy: state
        ? regeneratedEnergy(state.energy, Date.parse(state.energy_updated_at), Date.now())
        : TAP.maxEnergy,
      tapsToday: sameDay ? state.taps_today : 0,
      pointsToday: sameDay ? state.points_today : 0,
      totalTaps: state?.total_taps ?? 0,
      pointsBalance: user?.points_balance ?? 0,
    });
  } catch (e) { return handleAuthError(e); }
}

const bodySchema = z.object({
  taps: z.number().int().min(1).max(TAP.maxBatchTaps),
  idempotencyKey: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`tap:${s.userId}`, 120, 60_000).allowed)
      return jsonError(429, "rate_limited", "Slow down");
    const body = bodySchema.parse(await req.json());
    const db = requireDb();
    const { data, error } = await db.rpc("submit_taps", {
      p_user_id: s.userId,
      p_taps: body.taps,
      p_idempotency_key: `${s.userId}:${body.idempotencyKey}`,
    });
    if (error && migrationMissing(error))
      return jsonError(503, "migration_required", "Tap & Earn needs migration 0009 applied.");
    if (error) throw error;
    const { data: user } = await db
      .from("users").select("points_balance").eq("id", s.userId).maybeSingle();
    return NextResponse.json({
      ok: true, ...data, rules: TAP, pointsBalance: user?.points_balance ?? null,
    });
  } catch (e) { return handleAuthError(e); }
}
