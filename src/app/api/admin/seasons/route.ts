import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await requireAdmin(); const db = requireDb();
    const { data } = await db.from("seasons").select("*").order("created_at", { ascending: false });
    return NextResponse.json({ ok: true, seasons: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}
const seasonSchema = z.object({ name: z.string().min(2).max(120), status: z.enum(["draft", "planned", "active", "ended", "archived"]).default("draft"),
  startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional(),
  rewardBudgetMinor: z.number().int().min(0).default(0), currency: z.string().length(3).default("USD"),
  eligibility: z.record(z.unknown()).default({}), changeReason: z.string().max(500).optional() });
export async function POST(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const b = seasonSchema.parse(await req.json());
    const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) + "-" + Date.now().toString(36);
    const { data, error } = await db.from("seasons").insert({ slug, name: b.name, status: b.status, starts_at: b.startsAt ?? null, ends_at: b.endsAt ?? null, reward_budget_minor: b.rewardBudgetMinor, currency: b.currency, eligibility: b.eligibility }).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "season.create", "seasons", data.id, b);
    return NextResponse.json({ ok: true, season: data });
  } catch (e) { return handleAuthError(e); }
}
export async function PATCH(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = await req.json();
    // Date changes require a public reason (announcement history) — never silent extensions.
    if ((body.endsAt || body.startsAt) && !body.changeReason)
      return NextResponse.json({ ok: false, code: "reason_required", message: "Changing season dates requires a public changeReason" }, { status: 400 });
    const patch: Record<string, unknown> = {};
    if (body.status) patch.status = body.status;
    if (body.startsAt) patch.starts_at = body.startsAt;
    if (body.endsAt) patch.ends_at = body.endsAt;
    if (body.rewardBudgetMinor !== undefined) patch.reward_budget_minor = body.rewardBudgetMinor;
    const { data, error } = await db.from("seasons").update(patch).eq("id", body.id).select("*").single();
    if (error) throw error;
    if (body.changeReason) await db.from("announcements").insert({ slug: "season-update-" + Date.now().toString(36), title: `Season update: ${data.name}`, body: body.changeReason, created_by: admin.userId, status: "published", published_at: new Date().toISOString() });
    await audit(admin.userId, "season.update", "seasons", body.id, body);
    return NextResponse.json({ ok: true, season: data });
  } catch (e) { return handleAuthError(e); }
}
