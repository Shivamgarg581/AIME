import crypto from "node:crypto";
import { env } from "./env";

/** One-time-ish admin sign-in link sent by the bot to allowlisted admins only. */
export function createAdminLinkToken(telegramId: number): string {
  if (!env.sessionSecret) throw new Error("SESSION_SECRET not configured");
  const payload = { telegramId, exp: Math.floor(Date.now() / 1000) + 600, nonce: crypto.randomBytes(8).toString("hex") };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", env.sessionSecret).update("admin-link:" + body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyAdminLinkToken(token: string | null): { telegramId: number } | null {
  if (!token || !env.sessionSecret) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", env.sessionSecret).update("admin-link:" + body).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!payload.telegramId || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!env.adminTelegramIds.includes(String(payload.telegramId))) return null;
    return { telegramId: payload.telegramId };
  } catch { return null; }
}
