import { env } from "./env";
import { buildMiniAppLink } from "./telegram";
export async function sendTelegramMessage(chatId: number, text: string, startParam?: string) {
  if (!env.telegramBotToken) return { ok: false, reason: "bot token not configured" };
  const link = env.telegramBotUsername ? buildMiniAppLink(env.telegramBotUsername, env.telegramMiniAppShortName, startParam) : env.appUrl + "/app";
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: "Open AIME", url: link }]] } }),
  });
  return { ok: res.ok };
}
export const BOT_COMMANDS: Record<string, string> = {
  "/start": "Welcome to AIME. Earn points from tasks, games and referrals. Points are not cryptocurrency yet; a future airdrop depends on real settled revenue and published rules. No guaranteed earnings.",
  "/earn": "Open AIME -> Earn for today's tasks, check-in, quizzes and rewarded ads (when an ad provider is live).",
  "/airdrop": "Open AIME -> Airdrop for season status, eligibility and your estimate. Estimates are not guarantees and no token price exists yet.",
  "/invite": "Open AIME -> Profile -> Referrals for your personal invite link and QR code.",
  "/help": "AIME help: points come from verified activity. Never share your seed phrase, private key or OTP with anyone claiming to be AIME.",
};
