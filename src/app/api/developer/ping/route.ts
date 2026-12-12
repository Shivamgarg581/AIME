import { NextRequest, NextResponse } from "next/server";
import { handleAuthError, jsonError } from "@/lib/auth";
import { verifyApiKey } from "@/lib/developer";
export const dynamic = "force-dynamic";

/** Real key-authenticated endpoint: GET with Authorization: Bearer aime_live_… */
export async function GET(req: NextRequest) {
  try {
    const auth = req.headers.get("authorization") ?? "";
    const raw = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!raw) return jsonError(401, "unauthorized", "Send Authorization: Bearer <your API key>");
    const key = await verifyApiKey(raw);
    if (!key) return jsonError(401, "invalid_key", "API key is invalid or revoked");
    return NextResponse.json({ ok: true, service: "aime-platform",
      key: { name: key.name, prefix: key.key_prefix }, time: new Date().toISOString() });
  } catch (e) { return handleAuthError(e); }
}
