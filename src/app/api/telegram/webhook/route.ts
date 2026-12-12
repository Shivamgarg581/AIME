import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { BOT_COMMANDS, sendTelegramMessage, sendTelegramWelcome } from "@/lib/telegram-bot";
export async function POST(req: NextRequest) {
  // Telegram sends the secret set via setWebhook(secret_token).
  if (env.telegramWebhookSecret && req.headers.get("x-telegram-bot-api-secret-token") !== env.telegramWebhookSecret)
    return NextResponse.json({ ok: false }, { status: 401 });
  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const chatId: number | undefined = msg?.chat?.id;
  const text: string = msg?.text ?? "";
  if (chatId && text.startsWith("/")) {
    const [cmd, arg] = text.split(/\s+/);
    const reply = BOT_COMMANDS[cmd] ?? BOT_COMMANDS["/help"];
    const startParam = cmd === "/start" && arg ? arg : undefined; // deep-link referral payload
    if (cmd === "/start") await sendTelegramWelcome(chatId, startParam);
    else await sendTelegramMessage(chatId, reply, startParam);
  }
  return NextResponse.json({ ok: true });
}
