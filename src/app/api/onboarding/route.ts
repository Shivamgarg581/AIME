import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { decideReferralAttribution } from "@/lib/referral";

export const dynamic = "force-dynamic";

/**
 * Designer splash/onboarding backend.
 * GET: configured welcome bonus (settings 'welcome_bonus'.points, default 250),
 *      whether this user already claimed it, saved language / referral state.
 * POST: persists language on the user row, attributes an optional referral
 *      code with the existing anti-self/duplicate rules, and credits the
 *      one-time welcome bonus through the idempotent credit_points RPC
 *      (key welcome:<userId> — replaying onboarding never double-credits).
 */
async function welcomeConfig(db: any) {
  const { data } = await db.from("settings").select("value").eq("key", "welcome_bonus").maybeSingle();
  const points = Number(data?.value?.points);
  return Number.isFinite(points) && points >= 0 ? Math.floor(points) : 250;
}

export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: user }, points, { data: claimed }] = await Promise.all([
      db.from("users").select("id,username,first_name,language,referred_by,referral_code")
        .eq("id", s.userId).maybeSingle(),
      welcomeConfig(db),
      db.from("points_ledger").select("id,amount_points")
        .eq("user_id", s.userId).eq("idempotency_key", `welcome:${s.userId}`).maybeSingle(),
    ]);
    if (!user) return jsonError(404, "not_found", "User not found");
    return NextResponse.json({ ok: true, user, welcomeBonusPoints: points,
      welcomeClaimed: Boolean(claimed), welcomeAwarded: claimed?.amount_points ?? null,
      alreadyReferred: Boolean(user.referred_by) });
  } catch (e) { return handleAuthError(e); }
}

const bodySchema = z.object({
  language: z.enum(["en", "hi", "es", "pt", "tr"]),
  referralCode: z.string().trim().max(32).optional().default(""),
  termsAccepted: z.literal(true),
});

export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = bodySchema.parse(await req.json());
    const { data: user } = await db.from("users").select("*").eq("id", s.userId).maybeSingle();
    if (!user) return jsonError(404, "not_found", "User not found");

    // Referral attribution first: an invalid code must not half-complete setup.
    let referral: { status: string; reason: string } | null = null;
    const code = body.referralCode.trim().toUpperCase();
    if (code) {
      const { data: existingRef } = await db.from("referrals")
        .select("id,status").eq("referee_id", s.userId).maybeSingle();
      const alreadyReferred = Boolean(user.referred_by || existingRef);
      const { data: referrer } = await db.from("users").select("id")
        .eq("referral_code", code).maybeSingle();
      const decision = decideReferralAttribution({
        newUserId: s.userId, referralCode: code,
        referrerId: referrer?.id ?? null, alreadyReferred,
      });
      if (decision.status === "rejected" && !alreadyReferred)
        return jsonError(422, "invalid_referral", decision.reason === "self-referral is not allowed"
          ? "You cannot use your own referral code." : "That referral code was not found. Check it or leave it blank.");
      if (decision.status === "pending" && referrer) {
        await db.from("referrals").insert({ referrer_id: referrer.id, referee_id: s.userId, status: "pending" });
        await db.from("users").update({ referred_by: referrer.id }).eq("id", s.userId);
      }
      referral = { status: alreadyReferred ? "already_referred" : decision.status, reason: decision.reason };
    }

    await db.from("users").update({ language: body.language }).eq("id", s.userId);

    const points = await welcomeConfig(db);
    let awarded = 0; let alreadyClaimed = false;
    if (points > 0) {
      const { data: before } = await db.from("points_ledger").select("id,amount_points")
        .eq("user_id", s.userId).eq("idempotency_key", `welcome:${s.userId}`).maybeSingle();
      alreadyClaimed = Boolean(before);
      if (before) awarded = Number(before.amount_points || 0);
      else {
        const { data, error } = await db.rpc("credit_points", {
          p_user_id: s.userId, p_amount: points, p_reason: "Welcome bonus",
          p_source_type: "welcome", p_source_id: null,
          p_idempotency_key: `welcome:${s.userId}`, p_status: "verified",
          p_season_id: null, p_metadata: { language: body.language },
        });
        if (error) throw error;
        awarded = Number(data?.amount_points ?? points);
      }
    }
    return NextResponse.json({ ok: true, language: body.language, referral,
      welcomeBonusPoints: points, welcomeAwarded: awarded, welcomeAlreadyClaimed: alreadyClaimed });
  } catch (e) {
    if (e instanceof z.ZodError)
      return jsonError(400, "invalid_body", "Please accept the Terms and choose a language to continue.");
    return handleAuthError(e);
  }
}
