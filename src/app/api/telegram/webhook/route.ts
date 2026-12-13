import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { env } from "@/lib/env";
import { BOT_COMMANDS, sendTelegramMessage, sendTelegramWelcome } from "@/lib/telegram-bot";
import { createAdminLinkToken } from "@/lib/admin-link";

/** Telegram webhook is disabled until its secret is configured; never accept unauthenticated updates. */
export async function POST(req: NextRequest) {
  if (!env.telegramWebhookSecret || !env.telegramBotToken) {
    return NextResponse.json({ ok: false, code: "webhook_not_configured" }, { status: 503 });
  }
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  const expected = Buffer.from(env.telegramWebhookSecret);
  const received = Buffer.from(given);
  if (!given || received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return NextResponse.json({ ok: false, code: "unauthorized" }, { status: 401 });
  }

  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const chatId: number | undefined = msg?.chat?.id;
  const body: string = msg?.text ?? "";
  if (chatId && body.startsWith("/")) {
    const [rawCmd, arg] = body.split(/\s+/);
    const cmd = rawCmd.split("@")[0].toLowerCase();
    const reply = BOT_COMMANDS[cmd] ?? BOT_COMMANDS["/help"];
    const startParam = cmd === "/start" && arg ? arg : undefined;
    if (cmd === "/admin") {
      if (!msg?.from?.id || !env.adminTelegramIds.includes(String(msg.from.id))) {
        return NextResponse.json({ ok: true });
      }
      // Authentication links are credentials: never publish them in groups or channels.
      if (msg?.chat?.type !== "private" || chatId !== msg.from.id) {
        await sendTelegramMessage(chatId, "🔐 Admin sign-in links are available only in a private chat with the AIME bot. Send /admin there.");
        return NextResponse.json({ ok: true });
      }
      const link = `${env.appUrl}/api/auth/admin-link?token=${createAdminLinkToken(msg.from.id)}`;
      await sendTelegramMessage(chatId, `🔐 <b>Owner admin sign-in</b>\n\nOpen this link in your browser within 10 minutes:\n${link}\n\nNever share this link.`);
    } else if (cmd === "/start") await sendTelegramWelcome(chatId, startParam);
    else await sendTelegramMessage(chatId, reply, startParam);
  }
  return NextResponse.json({ ok: true });
}
