import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { metricCreateSchema } from "@/lib/marketing";
export const dynamic = "force-dynamic";

/**
 * Manual daily metrics per account (honest zeros until entered).
 * source stays 'manual' until an official platform API is connected.
 */
export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const { data, error } = await db.from("marketing_metrics").select("*")
      .order("metric_date", { ascending: false }).limit(200);
    if (error) throw error;
    return NextResponse.json({ ok: true, metrics: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = metricCreateSchema.parse(await req.json());
    const { data, error } = await db.from("marketing_metrics").upsert({
      account_id: body.accountId,
      metric_date: body.metricDate ?? new Date().toISOString().slice(0, 10),
      followers: body.followers,
      posts_published: body.postsPublished,
      engagement: body.engagement,
      clicks: body.clicks,
      source: "manual",
    }, { onConflict: "account_id,metric_date" }).select("*").single();
    if (error) throw error;
    // Keep the registry follower count in sync with the latest manual entry.
    await db.from("social_accounts").update({
      followers_count: body.followers, updated_at: new Date().toISOString(),
    }).eq("id", body.accountId);
    await audit(admin.userId, "marketing.metric.upsert", "marketing_metrics", data.id,
      { accountId: body.accountId, followers: body.followers });
    return NextResponse.json({ ok: true, metric: data });
  } catch (e) { return handleAuthError(e); }
}
