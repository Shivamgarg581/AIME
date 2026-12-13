import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateInitData, parseReferralStartParam } from "@/lib/telegram";
import { decideReferralAttribution } from "@/lib/referral";
import { requireDb } from "@/lib/supabase-server";
import { createSessionToken, setSessionCookie } from "@/lib/session";
import { env } from "@/lib/env";
import { jsonError, handleError } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({ initData: z.string().min(10).max(8192) });
function makeReferralCode() { return Math.random().toString(36).slice(2, 8).toUpperCase(); }

export async function POST(req: NextRequest) {
  try {
    if (!env.telegramBotToken || !env.sessionSecret)
      return jsonError(503, "credential_required", "Telegram bot token / session secret not configured. See docs/TELEGRAM.md.");
    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    if (!checkRateLimit(`auth:${ip}`, 30, 60_000).allowed) return jsonError(429, "rate_limited", "Too many attempts");
    const { initData } = bodySchema.parse(await req.json());
    const result = validateInitData(initData, env.telegramBotToken, { maxAgeSeconds: 3600 });
    if (!result.ok) return jsonError(401, "invalid_init_data", `Telegram validation failed: ${result.reason}`);
    const db = requireDb();
    const tg = result.user;
    const { data: existing, error: lookupError } = await db.from("users").select("*").eq("telegram_id", tg.id).maybeSingle();
    if (lookupError) throw lookupError;
    let user = existing;
    if (!user) {
      const { data, error } = await db.from("users").insert({
        telegram_id: tg.id, username: tg.username ?? null, first_name: tg.first_name ?? null,
        last_name: tg.last_name ?? null, language: tg.language_code ?? "en",
        referral_code: makeReferralCode(), status: "active",
      }).select("*").single();
      if (error) throw error;
      user = data;
      // Referral attribution from start_param (ref_CODE), anti self/duplicate.
      const code = result.startParam ? parseReferralStartParam(result.startParam) : null;
      if (code) {
        const { data: referrer } = await db.from("users").select("id").eq("referral_code", code).maybeSingle();
        const decision = decideReferralAttribution({ newUserId: user.id, referralCode: code, referrerId: referrer?.id ?? null, alreadyReferred: false });
        if (referrer) await db.from("referrals").insert({ referrer_id: referrer.id, referee_id: user.id, status: decision.status, rejection_reason: decision.status === "rejected" ? decision.reason : null });
        if (decision.status === "pending" && referrer) await db.from("users").update({ referred_by: referrer.id }).eq("id", user.id);
      }
    } else {
      await db.from("users").update({ username: tg.username ?? user.username, first_name: tg.first_name ?? user.first_name, last_seen_at: new Date().toISOString() }).eq("id", user.id);
    }
    setSessionCookie(createSessionToken(user.id, tg.id));
    return NextResponse.json({ ok: true, user: { id: user.id, telegramId: tg.id, username: user.username, firstName: user.first_name, referralCode: user.referral_code, pointsBalance: user.points_balance ?? 0, pendingPoints: user.pending_points ?? 0 } });
  } catch (e) { return handleError(e); }
}
