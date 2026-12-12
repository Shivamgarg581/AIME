import { createHash, randomBytes } from "crypto";
import { requireDb } from "./supabase-server";

/** Developer API keys: raw key shown once, only its SHA-256 hash is stored. */
export function generateApiKey(): { raw: string; prefix: string; hash: string } {
  const raw = `aime_live_${randomBytes(24).toString("hex")}`;
  return { raw, prefix: raw.slice(0, 17), hash: hashApiKey(raw) };
}
export function hashApiKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
export async function verifyApiKey(raw: string) {
  if (!raw.startsWith("aime_live_")) return null;
  const db = requireDb();
  const { data } = await db.from("developer_api_keys")
    .select("id,owner_user_id,name,status,key_prefix")
    .eq("key_hash", hashApiKey(raw)).eq("status", "active").maybeSingle();
  if (!data) return null;
  await db.from("developer_api_keys")
    .update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data;
}
export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}
/** SSRF guard for webhook test delivery: https only, no local/private hosts. */
export function isSafeWebhookUrl(value: string): boolean {
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 169 && b === 254)) return false;
  }
  if (host.includes(":")) return false; // raw IPv6 literals not accepted
  return true;
}
