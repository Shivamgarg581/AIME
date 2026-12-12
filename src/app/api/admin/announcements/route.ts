import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { announcementSchema } from "@/lib/validation";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await requireAdmin(); const db = requireDb();
    const { data } = await db.from("announcements").select("*").order("created_at", { ascending: false }).limit(50);
    return NextResponse.json({ ok: true, announcements: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}
export async function POST(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = announcementSchema.parse(await req.json());
    const slug = body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) + "-" + Date.now().toString(36);
    const { data, error } = await db.from("announcements").insert({ slug, title: body.title, body: body.body, audience: body.audience, is_pinned: body.pinned, expires_at: body.expiresAt ?? null, status: "published", published_at: new Date().toISOString(), created_by: admin.userId }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "announcement.create", "announcements", data.id, { title: body.title });
    return NextResponse.json({ ok: true, announcement: data });
  } catch (e) { return handleAuthError(e); }
}
