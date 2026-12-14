import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
/** Client SDK outcome diagnostic (Monetag support guidance): records whether
 *  show() promise resolved/rejected, so a missing postback can be split into
 *  "event never confirmed" vs "confirmed but postback not delivered".
 *  Never credits points; stores only ymid prefix like postback log. */
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    const body = await req.json().catch(() => ({}));
    const outcome = ["resolved", "rejected", "non_valued", "valued", "unconfirmed"].includes(body?.outcome) ? body.outcome : null;
    if (!outcome) return NextResponse.json({ ok: false }, { status: 400 });
    const ymid = typeof body?.ymid === "string" ? body.ymid : "";
    // Only accept diagnostics for the signed-in user's own ymid.
    if (!ymid.startsWith(`${s.userId}.`)) return NextResponse.json({ ok: false }, { status: 400 });
    const db = requireDb();
    await db.from("postback_attempts").insert({
      provider: "monetag_client",
      event_type: typeof body?.format === "string" ? body.format.slice(0, 32) : null,
      reward_event_type: typeof body?.rewardEventType === "string" ? body.rewardEventType.slice(0, 32) : null,
      zone_id: process.env.NEXT_PUBLIC_MONETAG_ZONE_ID ?? null,
      ymid_prefix: ymid.slice(0, 13),
      result_code: `client_${outcome}${typeof body?.error === "string" && body.error ? `:${body.error.slice(0, 60)}` : ""}`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
