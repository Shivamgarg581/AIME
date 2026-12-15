import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
const schema = z.object({ intentId: z.string().uuid(), result: z.string().max(120) });
/** Diagnostics only: records SDK promise outcome; never credits points. */
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`ad-diag:${s.userId}`, 20, 60_000).allowed)
      return NextResponse.json({ ok: true, ignored: "rate_limited" });
    const body = schema.parse(await req.json());
    const db = requireDb();
    await db.from("postback_attempts").insert({
      provider: "monetag_client", event_type: "client", reward_event_type: null,
      zone_id: "12477738", ymid_prefix: s.userId.slice(0, 6),
      result_code: `client:${body.result}`.slice(0, 120),
    });
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
