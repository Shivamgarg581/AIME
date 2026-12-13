/**
 * AIME AI Marketing Manager — shared logic (admin only).
 *
 * Template-based original content generation: deterministic, no external
 * AI API, no cost. Every template follows the project honesty rules:
 * points are not cryptocurrency, rewards come only from real settled
 * revenue, and nothing promises guaranteed earnings, token price, or an
 * airdrop date. Publishing is manual (owner posts, then marks published)
 * until official platform APIs are connected with owner authorization.
 */
import { z } from "zod";

export const MARKETING_PLATFORMS = [
  "telegram_channel", "telegram_group", "instagram", "x", "youtube",
  "facebook", "whatsapp_channel", "discord", "reddit", "threads",
  "linkedin", "medium", "github", "bluesky", "tiktok", "other",
] as const;
export type MarketingPlatform = (typeof MARKETING_PLATFORMS)[number];

export const PLATFORM_LABELS: Record<MarketingPlatform, string> = {
  telegram_channel: "Telegram Channel",
  telegram_group: "Telegram Group",
  instagram: "Instagram",
  x: "X (Twitter)",
  youtube: "YouTube",
  facebook: "Facebook",
  whatsapp_channel: "WhatsApp Channel",
  discord: "Discord",
  reddit: "Reddit",
  threads: "Threads",
  linkedin: "LinkedIn",
  medium: "Medium",
  github: "GitHub",
  bluesky: "Bluesky",
  tiktok: "TikTok",
  other: "Other",
};

export const ACCOUNT_STATUSES = ["planned", "created", "connected", "paused"] as const;
export const DRAFT_STATUSES = ["draft", "approved", "scheduled", "published", "archived"] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number];

/** Owner-approval workflow: draft -> approved -> scheduled -> published. */
export const DRAFT_TRANSITIONS: Record<DraftStatus, DraftStatus[]> = {
  draft: ["approved", "archived"],
  approved: ["scheduled", "published", "draft", "archived"],
  scheduled: ["published", "approved", "archived"],
  published: ["archived"],
  archived: ["draft"],
};
export function canTransition(from: string, to: string): boolean {
  return (DRAFT_TRANSITIONS[from as DraftStatus] ?? []).includes(to as DraftStatus);
}
/** Transitions the emergency stop blocks (anything toward going live). */
export function blockedByEmergencyStop(to: string): boolean {
  return to === "scheduled" || to === "published";
}

export const OFFICIAL_LINKS = {
  website: "https://aimecrypto.vercel.app",
  bot: "https://t.me/OfficialAimeBot",
  miniApp: "https://t.me/OfficialAimeBot/app",
  mint: "HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9",
  explorer:
    "https://explorer.solana.com/address/HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9",
} as const;

export const CONTENT_TOPICS = [
  "welcome", "what_is_aime", "how_it_works", "mini_app", "gaming",
  "airdrop_info", "token_launch", "security", "scam_warning", "faq",
  "roadmap", "referral", "education", "community",
] as const;
export type ContentTopic = (typeof CONTENT_TOPICS)[number];

type Template = { title: string; lines: string[]; hashtags: string[] };

const DISCLAIMER =
  "AIME Points are not cryptocurrency. Rewards, if any, come only from real settled revenue under published rules — no guaranteed earnings.";

const TEMPLATES: Record<ContentTopic, Template> = {
  welcome: {
    title: "Welcome to AIME",
    lines: [
      "👋 Welcome to AIME — a rewards, gaming and community ecosystem on Solana.",
      "Earn AIME Points daily from tasks, games, rewarded ads and referrals in our Telegram Mini App, and build your Season 1 position.",
      `Start here: ${OFFICIAL_LINKS.miniApp}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Solana", "#TelegramMiniApp", "#Web3", "#Airdrop"],
  },
  what_is_aime: {
    title: "What is AIME?",
    lines: [
      "💎 What is AIME?",
      "AIME is a community rewards ecosystem: a Telegram bot + Mini App where you earn points from real activity — tasks, 15 games, ads and referrals.",
      "The $AIME token is live on Solana Mainnet (Token-2022, 1 billion supply). Points stay separate from tokens until a published distribution.",
      `Learn more: ${OFFICIAL_LINKS.website}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Solana", "#Crypto", "#Web3Community"],
  },
  how_it_works: {
    title: "How AIME works",
    lines: [
      "🎯 How AIME works:",
      "1️⃣ Open the Mini App in Telegram — no extra signup.",
      "2️⃣ Earn points: daily check-in, tasks, games, rewarded ads, referrals.",
      "3️⃣ Climb the leaderboard and qualify under Season 1 rules.",
      "4️⃣ Rewards are funded only by real settled revenue, shared pro-rata by points.",
      `Try it: ${OFFICIAL_LINKS.miniApp}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#EarnPoints", "#Solana", "#Telegram"],
  },
  mini_app: {
    title: "AIME Mini App tour",
    lines: [
      "📱 Everything AIME, inside Telegram.",
      "Home, Earn, Play, Airdrop and Profile — check in daily, finish tasks, play 15 games and track your points ledger in real time.",
      `Open the Mini App: ${OFFICIAL_LINKS.miniApp}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#TelegramMiniApp", "#PlayAndEarn", "#Solana"],
  },
  gaming: {
    title: "15 games in AIME",
    lines: [
      "🎮 15 games. One leaderboard. Real points.",
      "From Cyber Runner to quick-fire quizzes, every game in the AIME Mini App earns points toward your Season 1 standing — skill and consistency win, not luck alone.",
      `Play now: ${OFFICIAL_LINKS.miniApp}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Web3Gaming", "#PlayAndEarn", "#Solana"],
  },
  airdrop_info: {
    title: "AIME Season 1 airdrop — how it works",
    lines: [
      "🪂 AIME Season 1: earn points, qualify under published rules.",
      "Points come from tasks, games, ads and referrals. Any distribution is claim-based and funded only by real settled revenue — we will never announce a date or amount we cannot back.",
      "Beware of fake airdrop links: we never ask for your seed phrase, private key, OTP or a deposit.",
      `Official bot only: ${OFFICIAL_LINKS.bot}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Airdrop", "#Solana", "#CryptoSafety"],
  },
  token_launch: {
    title: "$AIME is live on Solana Mainnet",
    lines: [
      "🚀 $AIME is officially live on Solana Mainnet.",
      "Token-2022 with native metadata (name, symbol and logo on-chain), 1,000,000,000 supply, 9 decimals.",
      `Mint: ${OFFICIAL_LINKS.mint}`,
      `Verify it yourself: ${OFFICIAL_LINKS.explorer}`,
      "Always verify the mint address before trusting any token claiming to be AIME.",
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Solana", "#TokenLaunch", "#Web3"],
  },
  security: {
    title: "Stay safe with AIME",
    lines: [
      "🔐 AIME security basics:",
      "• We never ask for your seed phrase, private key, password or OTP.",
      "• We never ask you to deposit SOL to \"unlock\" rewards.",
      "• Only trust links from our official bot and website.",
      `Official: ${OFFICIAL_LINKS.bot} · ${OFFICIAL_LINKS.website}`,
    ],
    hashtags: ["#CryptoSafety", "#AIME", "#Solana", "#StaySafe"],
  },
  scam_warning: {
    title: "Scam warning",
    lines: [
      "⚠️ Scam warning: fake AIME accounts and airdrop links are appearing.",
      "The only official bot is @OfficialAimeBot and the only official website is aimecrypto.vercel.app.",
      "Admins will never DM you first asking for money, keys or codes. Report impostors and stay safe.",
    ],
    hashtags: ["#ScamAlert", "#AIME", "#CryptoSafety"],
  },
  faq: {
    title: "AIME FAQ",
    lines: [
      "❓ AIME FAQ",
      "Are points the same as tokens? No — points are off-chain activity scores; $AIME is the on-chain token.",
      "How are rewards funded? Only from real settled revenue (ads, sponsors), shared pro-rata by points.",
      "Is earning guaranteed? No. Anyone promising guaranteed crypto earnings is not us.",
      `More: ${OFFICIAL_LINKS.website}`,
    ],
    hashtags: ["#AIME", "#FAQ", "#Solana", "#Web3"],
  },
  roadmap: {
    title: "AIME roadmap update",
    lines: [
      "🗺️ AIME progress so far:",
      "✅ Telegram bot + Mini App live",
      "✅ 15 games, tasks, referrals, rewarded ads",
      "✅ $AIME token created on Solana Mainnet",
      "🔜 Season 1 growth, more partners, advertiser portal",
      "We publish what is done, what is pending, and what is not promised.",
      `Follow along: ${OFFICIAL_LINKS.website}`,
    ],
    hashtags: ["#AIME", "#Roadmap", "#BuildInPublic", "#Solana"],
  },
  referral: {
    title: "Invite friends to AIME",
    lines: [
      "👥 Grow together on AIME.",
      "Invite friends with your personal referral link in the Mini App and earn points when they join and stay active — real people, real activity, no fake accounts.",
      `Get your link: ${OFFICIAL_LINKS.miniApp}`,
      DISCLAIMER,
    ],
    hashtags: ["#AIME", "#Referral", "#Telegram", "#Community"],
  },
  education: {
    title: "Solana basics: what is Token-2022?",
    lines: [
      "🎓 Solana basics: Token-2022 is Solana's newer token standard.",
      "$AIME uses only its Metadata Pointer + native Token Metadata — name, symbol and logo live on-chain, with no transfer fees, hooks or permanent delegate.",
      "Fewer risky extensions means wallets and explorers can display AIME cleanly.",
      `Check the mint: ${OFFICIAL_LINKS.explorer}`,
    ],
    hashtags: ["#Solana", "#Token2022", "#CryptoEducation", "#AIME"],
  },
  community: {
    title: "AIME community update",
    lines: [
      "💬 AIME community, this space is yours.",
      "Share your game scores, task tips and feedback. Be kind, no spam, no financial advice, and report scams to admins.",
      "The strongest ecosystems are built by genuine users — thank you for being early.",
      `Bot: ${OFFICIAL_LINKS.bot}`,
    ],
    hashtags: ["#AIME", "#Community", "#Web3Community", "#Solana"],
  },
};

export type GeneratedDraft = { title: string; body: string; hashtags: string[] };

/**
 * Generate an original template post for a platform/topic.
 * X posts are trimmed to 280 chars; Instagram gets a caption + hashtag
 * block; Telegram keeps the full text with links.
 */
export function generateDraft(platform: MarketingPlatform, topic: ContentTopic): GeneratedDraft {
  const t = TEMPLATES[topic];
  const tags = [...t.hashtags];
  let body: string;
  if (platform === "x") {
    const tagLine = tags.slice(0, 3).join(" ");
    const core = t.lines.filter((l) => l !== DISCLAIMER).slice(0, 3).join("\n");
    body = `${core}\n${tagLine}`;
    if (body.length > 280) body = body.slice(0, 277).trimEnd() + "…";
  } else if (platform === "instagram") {
    body = `${t.lines.join("\n\n")}\n\n.\n.\n.\n${tags.join(" ")}`;
  } else {
    body = `${t.lines.join("\n\n")}\n\n${tags.join(" ")}`;
  }
  return { title: t.title, body, hashtags: tags };
}

/** Phrases that must never appear in AIME marketing copy. */
export const BANNED_PHRASES = [
  "guaranteed earnings", "guaranteed profit", "guaranteed income",
  "guaranteed returns", "100% profit", "risk-free", "get rich",
  "double your money", "price will", "will moon",
] as const;
export function containsBannedPhrase(text: string): string | null {
  const lower = text.toLowerCase();
  // The honest disclaimer "no guaranteed earnings" is required copy, not a claim.
  const scrubbed = lower.replaceAll("no guaranteed earnings", "");
  return BANNED_PHRASES.find((p) => scrubbed.includes(p)) ?? null;
}

// --- API input schemas -------------------------------------------------

export const socialAccountSchema = z.object({
  platform: z.enum(MARKETING_PLATFORMS),
  username: z.string().trim().min(1).max(80),
  displayName: z.string().trim().max(120).optional(),
  url: z.string().url().max(2048).optional(),
  status: z.enum(ACCOUNT_STATUSES).default("planned"),
  followersCount: z.number().int().min(0).default(0),
  notes: z.string().trim().max(1000).optional(),
});

export const socialAccountPatchSchema = socialAccountSchema.partial().extend({
  id: z.string().uuid(),
});

export const draftCreateSchema = z.object({
  platform: z.enum(MARKETING_PLATFORMS),
  topic: z.string().trim().max(60).default("custom"),
  accountId: z.string().uuid().optional(),
  /** When true (and title/body omitted), generate from templates. */
  generate: z.boolean().default(false),
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  hashtags: z.array(z.string().trim().max(50)).max(30).optional(),
});

export const draftPatchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(DRAFT_STATUSES).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  hashtags: z.array(z.string().trim().max(50)).max(30).optional(),
  scheduledFor: z.string().datetime().optional(),
  publishedUrl: z.string().url().max(2048).optional(),
});

export const scheduleCreateSchema = z.object({
  draftId: z.string().uuid(),
  scheduledFor: z.string().datetime(),
});

export const metricCreateSchema = z.object({
  accountId: z.string().uuid(),
  metricDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  followers: z.number().int().min(0).default(0),
  postsPublished: z.number().int().min(0).default(0),
  engagement: z.number().int().min(0).default(0),
  clicks: z.number().int().min(0).default(0),
});
