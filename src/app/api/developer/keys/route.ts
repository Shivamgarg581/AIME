import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { generateApiKey } from "@/lib/developer";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const { data, error } = await db.from("developer_api_keys")
      .select("id,name,key_prefix,status,last_used_at,created_at,revoked_at")
      .eq("owner_user_id", s.userId).order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ ok: true, keys: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = z.object({ name: z.string().trim().min(1).max(80).default("Default key") })
      .parse(await req.json().catch(() => ({})));
    const { count } = await db.from("developer_api_keys")
      .select("*", { count: "exact", head: true })
      .eq("owner_user_id", s.userId).eq("status", "active");
    if ((count ?? 0) >= 5) return jsonError(400, "key_limit", "Maximum 5 active API keys. Revoke one first.");
    const key = generateApiKey();
    const { data, error } = await db.from("developer_api_keys").insert({
      owner_user_id: s.userId, name: body.name,
      key_prefix: key.prefix, key_hash: key.hash, status: "active",
    }).select("id,name,key_prefix,status,created_at").single();
    if (error) throw error;
    // Raw key returned exactly once; only its hash is stored.
    return NextResponse.json({ ok: true, key: data, rawKey: key.raw,
      note: "Copy this key now — it will not be shown again." });
  } catch (e) { return handleAuthError(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return jsonError(400, "id_required", "id query parameter is required");
    const { data, error } = await db.from("developer_api_keys")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("id", id).eq("owner_user_id", s.userId).select("id,status").maybeSingle();
    if (error) throw error;
    if (!data) return jsonError(404, "not_found", "Key not found");
    return NextResponse.json({ ok: true, key: data });
  } catch (e) { return handleAuthError(e); }
}
