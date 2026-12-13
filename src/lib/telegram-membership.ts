/**
 * Telegram channel/group membership verification via Bot API getChatMember.
 * The bot must be an admin of the chat for this to work on channels.
 * Fail closed: any API error means "not verified", never "verified".
 */
import { env } from "./env";

export type MembershipResult =
  | { ok: true; status: string }
  | { ok: false; reason: "not_member" | "unavailable"; status?: string };

/** Pure status check, exported for tests. */
export function isMemberStatus(status: unknown, isMember?: unknown): boolean {
  if (status === "creator" || status === "administrator" || status === "member") return true;
  // Restricted users may still be members of the chat.
  if (status === "restricted") return isMember === true;
  return false; // left, kicked, unknown
}

/** Accept "@aime_announcements", "aime_announcements" or a numeric chat id. */
export function normalizeChatId(raw: unknown): string | null {
  if (typeof raw === "number" && Number.isSafeInteger(raw)) return String(raw);
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (/^-?\d+$/.test(v)) return v;
  const name = v.startsWith("@") ? v.slice(1) : v;
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(name) ? `@${name}` : null;
}

export async function verifyChatMembership(
  chatId: string,
  telegramUserId: number,
  fetchFn: typeof fetch = fetch,
): Promise<MembershipResult> {
  if (!env.telegramBotToken) return { ok: false, reason: "unavailable" };
  try {
    const url = `https://api.telegram.org/bot${env.telegramBotToken}/getChatMember` +
      `?chat_id=${encodeURIComponent(chatId)}&user_id=${telegramUserId}`;
    const res = await fetchFn(url, { signal: AbortSignal.timeout(8000) });
    const json: any = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) return { ok: false, reason: "unavailable" };
    const status = json.result?.status as string | undefined;
    return isMemberStatus(status, json.result?.is_member)
      ? { ok: true, status: status! }
      : { ok: false, reason: "not_member", status };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
