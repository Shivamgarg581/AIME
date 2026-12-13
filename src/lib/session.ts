import crypto from "node:crypto";
import { cookies } from "next/headers";
import { env } from "./env";

export type SessionPayload = { userId: string; telegramId: number; exp: number };
const COOKIE = "aime_session";
const TTL_SECONDS = 60 * 60 * 24 * 7;

function sign(data: string): string {
  return crypto.createHmac("sha256", env.sessionSecret).update(data).digest("base64url");
}
export function createSessionToken(userId: string, telegramId: number): string {
  if (!env.sessionSecret) throw new Error("SESSION_SECRET not configured");
  const payload: SessionPayload = { userId, telegramId, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}
export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !env.sessionSecret) return null;
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (!payload || typeof payload.userId !== "string" || !payload.userId || !Number.isSafeInteger(payload.telegramId) || payload.telegramId <= 0 || !Number.isSafeInteger(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
export function setSessionCookie(token: string) {
  cookies().set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", path: "/", maxAge: TTL_SECONDS });
}
export function getSession(): SessionPayload | null {
  return verifySessionToken(cookies().get(COOKIE)?.value);
}
