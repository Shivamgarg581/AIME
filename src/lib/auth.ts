import { ZodError } from "zod";
import { NextResponse } from "next/server";
import { getSession, type SessionPayload } from "./session";
import { requireDb, CredentialRequiredError } from "./supabase-server";
import { env } from "./env";

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status });
}
export function handleError(e: unknown) {
  if (e instanceof ZodError || e instanceof SyntaxError) return jsonError(400, "invalid_request", "Invalid request. Check the submitted values.");
  if (e instanceof CredentialRequiredError)
    return jsonError(503, "credential_required", `This feature needs the ${e.integration} integration configured (see docs/SETUP.md). Nothing was faked or simulated.`);
  console.error(e);
  return jsonError(500, "internal_error", "Internal server error");
}
export function requireSession(): SessionPayload {
  const s = getSession();
  if (!s) throw new AuthError(401, "unauthorized", "Sign in with Telegram first");
  return s;
}
export class AuthError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
export function handleAuthError(e: unknown) {
  if (e instanceof AuthError) return jsonError(e.status, e.code, e.message);
  return handleError(e);
}
/** Admin = ADMIN_TELEGRAM_IDS allowlist OR an admin_roles row. Server-side only; no browser PIN. */
export async function requireAdmin(): Promise<SessionPayload & { role: string }> {
  const s = requireSession();
  if (env.adminTelegramIds.includes(String(s.telegramId))) return { ...s, role: "owner" };
  const db = requireDb();
  const { data } = await db.from("admin_roles").select("role").eq("user_id", s.userId).maybeSingle();
  if (!data) throw new AuthError(403, "forbidden", "Admin access required");
  return { ...s, role: data.role as string };
}
export async function audit(actorId: string | null, action: string, entity: string, entityId: string | null, details: Record<string, unknown>) {
  try {
    const db = requireDb();
    await db.from("audit_logs").insert({ actor_user_id: actorId, actor_type: actorId ? "admin" : "system", action, entity_type: entity, entity_id: entityId, metadata: details });
  } catch { /* audit must never break the main operation */ }
}
