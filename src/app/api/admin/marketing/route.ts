import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";

/** Marketing Manager overview: registry, drafts, calendar, honest metrics. */
export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const [accounts, drafts, schedule, metrics, settings] = await Promise.all([
      db.from("social_accounts").select("*").order("platform").order("username"),
      db.from("content_drafts").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("content_schedule").select("*").order("scheduled_for", { ascending: true }).limit(100),
      db.from("marketing_metrics").select("*").order("metric_date", { ascending: false }).limit(100),
      db.from("marketing_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    const firstError = accounts.error ?? drafts.error ?? schedule.error ?? metrics.error ?? settings.error;
    if (firstError) {
      const missing = ["42P01", "PGRST205"].includes(String(firstError.code));
      return NextResponse.json(
        {
          ok: false,
          code: missing ? "migration_required" : "db_error",
          message: missing
            ? "Marketing tables not found. Apply supabase/migrations/0008_marketing.sql, then reload. Nothing is faked meanwhile."
            : "Marketing data could not be loaded.",
        },
        { status: missing ? 503 : 500 },
      );
    }
    const accountRows = accounts.data ?? [];
    const draftRows = drafts.data ?? [];
    const metricRows = metrics.data ?? [];
    return NextResponse.json({
      ok: true,
      accounts: accountRows,
      drafts: draftRows,
      schedule: schedule.data ?? [],
      metrics: metricRows,
      emergencyStop: Boolean(settings.data?.emergency_stop),
      summary: {
        totalAccounts: accountRows.length,
        connectedAccounts: accountRows.filter((a: any) => a.status === "connected").length,
        totalFollowers: accountRows.reduce((s: number, a: any) => s + Number(a.followers_count ?? 0), 0),
        draftsByStatus: Object.fromEntries(
          ["draft", "approved", "scheduled", "published", "archived"].map((s) => [
            s, draftRows.filter((d: any) => d.status === s).length,
          ]),
        ),
        // Honest zeros until real metrics are entered / APIs connected.
        totalEngagement: metricRows.reduce((s: number, m: any) => s + Number(m.engagement ?? 0), 0),
        totalClicks: metricRows.reduce((s: number, m: any) => s + Number(m.clicks ?? 0), 0),
      },
    });
  } catch (e) { return handleAuthError(e); }
}
