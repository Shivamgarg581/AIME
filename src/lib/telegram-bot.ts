import { env } from "./env";
import { buildMiniAppLink } from "./telegram";

function miniAppLink(startParam?: string) {
  return env.telegramBotUsername
    ? buildMiniAppLink(env.telegramBotUsername, env.telegramMiniAppShortName, startParam)
    : env.appUrl + "/app";
}

function keyboard(startParam?: string) {
  return {
    inline_keyboard: [
      [{ text: "🚀 Open AIME", url: miniAppLink(startParam) }],
      [
        { text: "🎯 Earn", url: miniAppLink("earn") },
        { text: "🎮 Play", url: miniAppLink("play") },
      ],
      [
        { text: "👥 Invite Friends", url: miniAppLink("referrals") },
        { text: "🪂 Airdrop", url: miniAppLink("airdrop") },
      ],
    ],
  };
}

export async function sendTelegramMessage(chatId: number, text: string, startParam?: string) {
  if (!env.telegramBotToken) return { ok: false, reason: "bot token not configured" };
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", reply_markup: keyboard(startParam) }),
  });
  return { ok: res.ok };
}

export async function sendTelegramWelcome(chatId: number, startParam?: string) {
  if (!env.telegramBotToken) return { ok: false, reason: "bot token not configured" };
  const caption = [
    "💎 <b>Welcome to AIME!</b>",
    "",
    "Earn genuine <b>AIME Points</b> every day:",
    "🎯 Daily tasks & check-in",
    "🎮 15 games",
    "📺 Rewarded ads",
    "👥 Referral rewards",
    "",
    "🏆 Climb ranks, join <b>Season 1</b> and share real ecosystem rewards.",
    "",
    "<i>Points are not cryptocurrency yet. Future rewards depend on real settled revenue and published rules. Rewards come from real settled revenue, shared by points.</i>",
    "",
    "👇 Tap <b>Open AIME</b> to start",
  ].join("\n");
  // Motion sticker first, then the animated welcome with buttons.
  await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendSticker`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, sticker: env.appUrl + "/designer/aime-sticker.webm" }),
  }).catch(() => null);
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendAnimation`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      animation: env.appUrl + "/designer/aime-welcome.mp4",
      caption,
      parse_mode: "HTML",
      reply_markup: keyboard(startParam),
    }),
  });
  if (!res.ok) return sendTelegramMessage(chatId, caption, startParam);
  return { ok: true };
}

export const BOT_COMMANDS: Record<string, string> = {
  "/start": "💎 <b>Welcome to AIME!</b>\n\nEarn genuine points from tasks, games, ads and referrals.\n\n<i>Points are not cryptocurrency yet; future rewards depend on real settled revenue and published rules. Rewards come from real settled revenue, shared by points.</i>",
  "/earn": "🎯 <b>Earn today</b>\n\nOpen AIME → Earn for daily check-in, tasks, quizzes and rewarded ads.",
  "/play": "🎮 <b>Play & earn</b>\n\nOpen AIME → Play for 15 games, including Cyber Runner. Beat your best score!",
  "/airdrop": "🪂 <b>Airdrop</b>\n\nOpen AIME → Airdrop for season status, eligibility and your estimate. Estimates come from real settled revenue and no token price exists yet.",
  "/invite": "👥 <b>Invite friends</b>\n\nOpen AIME → Profile → Referrals for your personal invite link and QR code. Earn when friends stay active.",
  "/help": "🆘 <b>AIME help</b>\n\nPoints come from verified activity only. Never share your seed phrase, private key or OTP with anyone claiming to be AIME. Support is inside the app: Profile → Help.",
};
