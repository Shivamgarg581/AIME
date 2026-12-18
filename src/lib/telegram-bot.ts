import { env } from "./env";
import { buildMiniAppLink } from "./telegram";
import { CHANNEL_URL, GROUP_URL, AIME_MINT_ADDRESS } from "./public-data";

function miniAppLink(startParam?: string) {
  return env.telegramBotUsername
    ? buildMiniAppLink(env.telegramBotUsername, env.telegramMiniAppShortName, startParam)
    : env.appUrl + "/app";
}

export type WelcomeProfile = {
  firstName?: string | null;
  returning?: boolean;
  pointsBalance?: number | null;
};

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Button hierarchy: one full-width primary action, secondary earn/play pair,
 * then tertiary community links. Returning users continue, new users join.
 */
export function welcomeKeyboard(startParam?: string, returning = false) {
  return {
    inline_keyboard: [
      [{ text: returning ? "▶️ Continue Earning" : "🚀 Join Airdrop", url: miniAppLink(startParam) }],
      [
        { text: "🎁 Earn Points", url: miniAppLink("earn") },
        { text: "🎮 Play Games", url: miniAppLink("play") },
      ],
      [
        { text: "👥 Invite Friends", url: miniAppLink("referrals") },
        { text: "🪂 Airdrop", url: miniAppLink("airdrop") },
      ],
      [
        { text: "📢 Channel", url: CHANNEL_URL },
        { text: "💬 Community", url: GROUP_URL },
      ],
    ],
  };
}

function keyboard(startParam?: string) {
  return welcomeKeyboard(startParam, false);
}

/** Short, benefit-first welcome. Personal for returning users. */
export function buildWelcomeCaption(profile: WelcomeProfile = {}) {
  const name = profile.firstName?.trim() ? `, ${escapeHtml(profile.firstName.trim())}` : "";
  if (profile.returning) {
    const balance = Math.max(0, Math.floor(Number(profile.pointsBalance ?? 0)));
    return [
      `👋 <b>Welcome back${name}!</b>`,
      "",
      `💎 Balance: <b>${balance.toLocaleString("en-IN")} PTS</b>`,
      "⚡ Tap, play, complete tasks & invite friends to grow it.",
      "",
      "👇 Continue your Season 1 journey",
    ].join("\n");
  }
  return [
    `🚀 <b>Welcome to AIME${name}!</b>`,
    "",
    "🎁 <b>Season 1 Airdrop is LIVE</b>",
    "⚡ Tap & Earn · 🎮 Games · 🎯 Daily tasks · 👥 Referrals",
    "",
    "<i>Points are separate from $AIME tokens.</i>",
    "👇 Join free and start earning points",
  ].join("\n");
}

export async function sendTelegramMessage(chatId: number, text: string, startParam?: string) {
  if (!env.telegramBotToken) return { ok: false, reason: "bot token not configured" };
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", reply_markup: keyboard(startParam) }),
  });
  return { ok: res.ok };
}

export async function sendTelegramWelcome(chatId: number, startParam?: string, profile: WelcomeProfile = {}) {
  if (!env.telegramBotToken) return { ok: false, reason: "bot token not configured" };
  const caption = buildWelcomeCaption(profile);
  // One small 320px mascot animation only — no separate large sticker,
  // so the caption and primary button stay visible without scrolling.
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendAnimation`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      animation: env.appUrl + "/designer/aime-welcome-small.mp4",
      width: 320,
      height: 320,
      caption,
      parse_mode: "HTML",
      reply_markup: welcomeKeyboard(startParam, Boolean(profile.returning)),
    }),
  });
  if (!res.ok) return sendTelegramMessage(chatId, caption, startParam);
  return { ok: true };
}

export const BOT_COMMANDS: Record<string, string> = {
  "/start": "🚀 <b>Welcome to AIME!</b>\n\n🎁 Season 1 Airdrop is LIVE — tap, play, complete tasks & invite friends to earn points.\n\n<i>Points are separate from $AIME tokens.</i>",
  "/earn": "🎯 <b>Earn today</b>\n\nOpen AIME → Earn for daily check-in, tasks, quizzes and rewarded ads.",
  "/play": "🎮 <b>Play & earn</b>\n\nOpen AIME → Play for 15 games, including Cyber Runner. Beat your best score!",
  "/airdrop": "🪂 <b>Airdrop</b>\n\nOpen AIME → Airdrop for season status, eligibility and your estimate. Estimates come from real settled revenue and no token price exists yet.",
  "/invite": "👥 <b>Invite friends</b>\n\nOpen AIME → Profile → Referrals for your personal invite link and QR code. Earn when friends stay active.",
  "/help": "🆘 <b>AIME help</b>\n\nPoints come from verified activity only. Never share your seed phrase, private key or OTP with anyone claiming to be AIME. Support is inside the app: Profile → Help.",
};

// Kept for the official-links guard: mint is shown in-app / on the website,
// not in the short welcome caption.
export const OFFICIAL_MINT = AIME_MINT_ADDRESS;
