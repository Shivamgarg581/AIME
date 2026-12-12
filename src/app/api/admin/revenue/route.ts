import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await requireAdmin(); const db = requireDb();
    const [{ data: txns }, { data: allocations }, { data: reserves }, { data: settings }] = await Promise.all([
      db.from("revenue_transactions").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("revenue_allocations").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("reward_reserves").select("*"),
      db.from("settings").select("*").eq("key", "allocation_bps").maybeSingle()]);
    return NextResponse.json({ ok: true, transactions: txns ?? [], allocations: allocations ?? [], reserves: reserves ?? [],
      allocationBps: settings?.value ?? { community: 5000, business: 2500, operations: 1500, security: 1000 } });
  } catch (e) { return handleAuthError(e); }
}
const recordSchema = z.object({ amountMinor: z.number().int().positive(), currency: z.string().length(3).default("USD"),
  source: z.enum(["monetag", "adsgram", "direct_sponsor", "offerwall", "sponsorship", "affiliate", "other"]),
  status: z.enum(["pending", "settled"]).default("settled"), externalRef: z.string().max(200).optional(), note: z.string().max(500).optional() });
export async function POST(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = recordSchema.parse(await req.json());
    const { data: provider } = await db.from("ad_providers").select("id").eq("slug", body.source).maybeSingle();
    if (body.status === "settled") {
      // Allocation snapshot at settlement (0004 RPC); future setting changes never rewrite this.
      const { data, error } = await db.rpc("record_settled_revenue", {
        p_provider_id: provider?.id ?? null, p_provider_reference: body.externalRef ?? `manual-${Date.now()}`,
        p_amount_minor: body.amountMinor, p_currency: body.currency,
        p_metadata: { source: body.source, note: body.note ?? null, recorded_by: admin.userId } });
      if (error) throw error;
      await audit(admin.userId, "revenue.settled", "revenue_transactions", data?.id ?? null, body);
      return NextResponse.json({ ok: true, result: data });
    }
    const { data, error } = await db.from("revenue_transactions").insert({
      provider_id: provider?.id ?? null, provider_reference: body.externalRef ?? null,
      amount_minor: body.amountMinor, currency: body.currency, status: "pending",
      metadata: { source: body.source, note: body.note ?? null, recorded_by: admin.userId } }).select("*").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, transaction: data, note: "Pending revenue is NOT counted in the community reserve until settled." });
  } catch (e) { return handleAuthError(e); }
}
export async function PATCH(req: NextRequest) {
  try { const admin = await requireAdmin(); const db = requireDb();
    const body = z.object({ community: z.number().int().min(0).max(10000), business: z.number().int().min(0).max(10000), operations: z.number().int().min(0).max(10000), security: z.number().int().min(0).max(10000) }).parse(await req.json());
    if (body.community + body.business + body.operations + body.security !== 10000)
      return NextResponse.json({ ok: false, code: "bps_sum", message: "Allocation must sum to 10000 bps" }, { status: 400 });
    const { error } = await db.from("settings").upsert({ key: "allocation_bps", value: body, updated_by: admin.userId });
    if (error) throw error;
    await audit(admin.userId, "allocation.update_future_only", "settings", null, body);
    return NextResponse.json({ ok: true, note: "Applies to future settled revenue only; past community reserves unchanged." });
  } catch (e) { return handleAuthError(e); }
}
