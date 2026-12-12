import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createHmac } from "crypto";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { generateWebhookSecret, isSafeWebhookUrl } from "@/lib/developer";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const { data, error } = await db.from("developer_webhooks")
      .select("id,url,status,last_status,last_tested_at,created_at")
      .eq("owner_user_id", s.userId).order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ ok: true, webhooks: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = z.object({ url: z.string().trim().url().max(2048) }).parse(await req.json());
    if (!isSafeWebhookUrl(body.url))
      return jsonError(400, "unsafe_url", "Webhook URL must be a public https:// URL");
    const secret = generateWebhookSecret();
    const { data, error } = await db.from("developer_webhooks").insert({
      owner_user_id: s.userId, url: body.url, signing_secret: secret, status: "active",
    }).select("id,url,status,created_at").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, webhook: data, signingSecret: secret,
      note: "Copy the signing secret now — deliveries are signed with HMAC-SHA256 in the x-aime-signature header." });
  } catch (e) { return handleAuthError(e); }
}

/** Send a signed test event to one of the caller's own webhooks. */
export async function PATCH(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    if (!checkRateLimit(`webhook-test:${s.userId}`, 10, 60 * 60 * 1000).allowed)
      return jsonError(429, "rate_limited", "Too many webhook tests. Try again later.");
    const body = z.object({ id: z.string().uuid(), action: z.enum(["test", "disable", "enable"]) })
      .parse(await req.json());
    const { data: hook, error } = await db.from("developer_webhooks")
      .select("*").eq("id", body.id).eq("owner_user_id", s.userId).maybeSingle();
    if (error) throw error;
    if (!hook) return jsonError(404, "not_found", "Webhook not found");
    if (body.action !== "test") {
      const status = body.action === "disable" ? "disabled" : "active";
      await db.from("developer_webhooks").update({ status, updated_at: new Date().toISOString() }).eq("id", hook.id);
      return NextResponse.json({ ok: true, status });
    }
    if (!isSafeWebhookUrl(hook.url)) return jsonError(400, "unsafe_url", "Webhook URL is not a public https:// URL");
    const payload = JSON.stringify({ event: "aime.webhook.test", sent_at: new Date().toISOString() });
    const signature = createHmac("sha256", hook.signing_secret).update(payload).digest("hex");
    let status = 0;
    try {
      const res = await fetch(hook.url, { method: "POST", redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json", "x-aime-signature": signature },
        body: payload });
      status = res.status;
    } catch { status = 0; }
    await db.from("developer_webhooks").update({
      last_status: status || null, last_tested_at: new Date().toISOString(),
      updated_at: new Date().toISOString() }).eq("id", hook.id);
    return NextResponse.json({ ok: status >= 200 && status < 300, deliveredStatus: status,
      message: status ? `Your endpoint responded ${status}` : "Delivery failed (timeout or connection error)" });
  } catch (e) { return handleAuthError(e); }
}
