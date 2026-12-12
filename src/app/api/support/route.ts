import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const { data } = await db.from("support_tickets")
      .select("id,subject,body,category,status,priority,created_at")
      .eq("user_id", s.userId).order("created_at", { ascending: false }).limit(20);
    return NextResponse.json({ ok: true, tickets: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}
export async function POST(req: NextRequest) {
  try {
    const s = requireSession();
    if (!checkRateLimit(`support:${s.userId}`, 5, 60_000).allowed)
      return jsonError(429, "rate_limited", "Too many tickets — please wait a minute");
    const body = z.object({
      topic: z.enum(["Missing Task / Ad Reward", "Account Verification Appeal", "Bug Report"]),
      details: z.string().trim().min(5).max(2000),
    }).parse(await req.json());
    const db = requireDb();
    const { data, error } = await db.from("support_tickets").insert({
      user_id: s.userId, subject: body.topic, body: body.details, category: body.topic,
    }).select("id,subject,status,created_at").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, ticket: data });
  } catch (e) { return handleAuthError(e); }
}
