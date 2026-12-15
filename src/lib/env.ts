/** Central env access. Secrets are server-only; never import this into client components. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN ?? "").trim(),
  telegramBotUsername: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "",
  telegramMiniAppShortName: process.env.NEXT_PUBLIC_TELEGRAM_MINI_APP_SHORT_NAME ?? "app",
  telegramWebhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET ?? "",
  sessionSecret: process.env.SESSION_SECRET ?? "",
  adminTelegramIds: (process.env.ADMIN_TELEGRAM_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  adsgramRewardBlockId: (process.env.NEXT_PUBLIC_ADSGRAM_REWARD_BLOCK_ID ?? "65492").trim(),
  adsgramInterstitialBlockId: (process.env.NEXT_PUBLIC_ADSGRAM_INTERSTITIAL_BLOCK_ID ?? "int-65493").trim(),
  adsgramTaskBlockId: (process.env.NEXT_PUBLIC_ADSGRAM_TASK_BLOCK_ID ?? "task-65494").trim(),
  adsgramPostbackSecret: ((process.env.ADSGRAM_POSTBACK_SECRET ?? process.env.ADSGRAM_REWARD_SECRET ?? "")).trim(),
  monetagZoneId: (process.env.NEXT_PUBLIC_MONETAG_ZONE_ID ?? "12495556").trim(),
  monetagPostbackSecret: ((process.env.MONETAG_POSTBACK_SECRET ?? process.env.MONETAG_REWARD_SECRET ?? "")).trim(),
  directSponsorPostbackSecret: process.env.DIRECT_SPONSOR_POSTBACK_SECRET ?? "",
  offerwallPostbackSecret: process.env.OFFERWALL_POSTBACK_SECRET ?? "",
  /** Dev-only simulated ad reward. MUST stay false in production. */
  devMockAds: process.env.AIME_DEV_MOCK_ADS === "true" && process.env.NODE_ENV !== "production",
  solanaRpcUrl: process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com",
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};
export function integrationStatus() {
  return {
    supabase: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
    telegramBot: Boolean(env.telegramBotToken),
    session: Boolean(env.sessionSecret),
    adsgram: Boolean(env.adsgramRewardBlockId && env.adsgramPostbackSecret),
    monetag: Boolean(env.monetagZoneId && env.monetagPostbackSecret),
    devMockAds: env.devMockAds,
    solanaCluster: env.solanaRpcUrl.includes("mainnet") ? "mainnet-beta" as const : "devnet" as const,
  };
}
