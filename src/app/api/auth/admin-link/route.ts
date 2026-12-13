import { NextRequest, NextResponse } from "next/server";
import { verifyAdminLinkToken } from "@/lib/admin-link";
import { requireDb } from "@/lib/supabase-server";
import { createSessionToken, setSessionCookie } from "@/lib/session";
import { env } from "@/lib/env";

export async function GET(req: NextRequest) {
  const verified = verifyAdminLinkToken(req.nextUrl.searchParams.get("token"));
  if (!verified) return NextResponse.redirect(new URL("/admin/token?error=link_expired", env.appUrl));
  const db = requireDb();
  let { data: user } = await db.from("users").select("id").eq("telegram_id", verified.telegramId).maybeSingle();
  if (!user) {
    const { data, error } = await db.from("users").insert({
      telegram_id: verified.telegramId, first_name: "Owner", language: "en",
      referral_code: Math.random().toString(36).slice(2, 8).toUpperCase(), status: "active",
    }).select("id").single();
    if (error) return NextResponse.redirect(new URL("/admin/token?error=account", env.appUrl));
    user = data;
  }
  setSessionCookie(createSessionToken(user.id, verified.telegramId));
  return NextResponse.redirect(new URL("/admin/token", env.appUrl));
}
