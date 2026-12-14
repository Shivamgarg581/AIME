import { NextResponse } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
/** Admin ad diagnostics: failed/pending/rejected/successful breakdown. */
export async function GET() {
  try {
    await requireAdmin(); const db = requireDb();
    const [{ data: attempts }, { data: events }] = await Promise.all([
      db.from("postback_attempts").select("provider,event_type,reward_event_type,zone_id,result_code,created_at").order("created_at",{ascending:false}).limit(200),
      db.from("ad_events").select("points_awarded,ledger_entry_id,created_at").order("created_at",{ascending:false}).limit(200),
    ]);
    const byResult: Record<string, number> = {};
    for (const a of attempts ?? []) byResult[a.result_code] = (byResult[a.result_code] ?? 0) + 1;
    const credited = (events ?? []).filter((e:any)=>Number(e.points_awarded)>0 && e.ledger_entry_id);
    return NextResponse.json({ ok:true, byResult,
      totals:{ attempts:(attempts??[]).length, adEvents:(events??[]).length, credited:credited.length,
        pointsCredited: credited.reduce((n:number,e:any)=>n+Number(e.points_awarded),0),
        rejected:(attempts??[]).filter((a:any)=>String(a.result_code).startsWith("bad_")||String(a.result_code).startsWith("no_credit")).length,
        pending:(attempts??[]).filter((a:any)=>String(a.result_code).startsWith("client_")).length },
      recentAttempts:(attempts??[]).slice(0,30) });
  } catch(e){ return handleAuthError(e); }
}
