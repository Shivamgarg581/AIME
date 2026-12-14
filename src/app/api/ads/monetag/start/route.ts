import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireSession, handleAuthError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { env } from "@/lib/env";
export const dynamic = "force-dynamic";
export async function POST() {
  try {
    const session = requireSession();
    const db = requireDb();
    if (!env.monetagZoneId || !env.monetagPostbackSecret) return NextResponse.json({ok:false,error:"Monetag configuration incomplete"}, {status:503});
    const {data: provider,error} = await db.from("ad_providers").select("id").eq("slug","monetag").eq("is_active",true).maybeSingle();
    if(error) throw error;
    if(!provider) return NextResponse.json({ok:false,error:"Monetag inactive"}, {status:503});
    const {data: placement,error: placementError} = await db.from("ad_placements").select("id").eq("provider_id",provider.id).eq("format","rewarded").eq("is_active",true).limit(1).maybeSingle();
    if(placementError) throw placementError;
    if(!placement) return NextResponse.json({ok:false,error:"Reward placement inactive"}, {status:503});
    return NextResponse.json({ok:true,ymid:session.userId+"."+randomUUID(),zoneId:env.monetagZoneId},{headers:{"Cache-Control":"no-store"}});
  } catch(e) { return handleAuthError(e); }
}
