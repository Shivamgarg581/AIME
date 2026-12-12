import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";

/**
 * Optional sponsor acknowledgments. Public list shows ONLY rows with
 * consent_to_publish AND owner approval (moderated in DB) — no fake
 * sponsors. Submissions are rate-limited and stored server-side only.
 * Acknowledgment is a thank-you note; sponsorship gives no ownership,
 * control, token return, or investment rights.
 */
export async function GET() {
  const db = supabaseAdmin();
  if (!db) return NextResponse.json({ ok: true, sponsors: [] });
  try {
    const { data, error } = await db
      .from("sponsor_acknowledgments")
      .select("display_name,message,created_at")
      .eq("consent_to_publish", true)
      .eq("approved", true)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return NextResponse.json({ ok: true, sponsors: data ?? [] });
  } catch {
    // Table may not be migrated yet — honest empty list, never fake.
    return NextResponse.json({ ok: true, sponsors: [] });
  }
}

const schema = z.object({
  displayName: z.string().trim().min(1).max(60),
  message: z.string().trim().max(280).optional().default(""),
  consentToPublish: z.boolean(),
  // Honeypot: real users never fill this hidden field.
  website: z.string().max(0).optional().default(""),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`sponsor-ack:${ip}`, 3, 60 * 60 * 1000).allowed) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", message: "Too many submissions. Try again later." },
      { status: 429 },
    );
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "invalid", message: "Name (1-60 chars) and consent choice are required; message max 280 chars." },
      { status: 400 },
    );
  }
  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { ok: false, code: "unavailable", message: "Acknowledgments are not available right now." },
      { status: 503 },
    );
  }
  const { error } = await db.from("sponsor_acknowledgments").insert({
    display_name: parsed.data.displayName,
    message: parsed.data.message || null,
    consent_to_publish: parsed.data.consentToPublish,
    approved: false,
  });
  if (error) {
    return NextResponse.json(
      { ok: false, code: "unavailable", message: "Could not save right now. Please try later." },
      { status: 503 },
    );
  }
  return NextResponse.json({
    ok: true,
    message: parsed.data.consentToPublish
      ? "Thank you! Your acknowledgment will appear after owner review."
      : "Thank you! Saved privately; it will not be published.",
  });
}
