import crypto from "node:crypto";
import { env } from "../env";
import { verifyMonetagSecret } from "./monetag";

/**
 * Modular ad-provider abstraction. A provider is only "live" when its
 * credentials are configured. Rewards are credited ONLY from verified
 * server postbacks (or the explicitly gated dev mock). No artificial
 * impressions/clicks; only provider-permitted incentivized placements.
 */
export type AdProviderId = "monetag" | "adsgram" | "direct_sponsor" | "offerwall";
export interface AdProvider {
  id: AdProviderId; name: string; configured: boolean;
  /** Verify a postback signature. Providers differ; default scheme: hex HMAC-SHA256 of `${eventId}.${userId}.${rewardPoints}` with the provider secret, sent as `signature`. Replace per provider docs when onboarding. */
  verifyPostback(p: { eventId: string; userId: string; rewardPoints: number; signature: string }): boolean;
}
function hmacVerifier(secret: string) {
  return ({ eventId, userId, rewardPoints, signature }: { eventId: string; userId: string; rewardPoints: number; signature: string }) => {
    if (!secret || !signature) return false;
    const expected = crypto.createHmac("sha256", secret).update(`${eventId}.${userId}.${rewardPoints}`).digest("hex");
    return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  };
}
export const AD_PROVIDERS: Record<AdProviderId, AdProvider> = {
  // Monetag does not HMAC-sign postbacks: authentication is the secret token
  // embedded in the dashboard postback URL (see src/lib/ads/monetag.ts).
  // `signature` here carries that secret for interface compatibility; the
  // route's Monetag handler verifies it via verifyMonetagSecret directly.
  monetag: { id: "monetag", name: "Monetag", configured: Boolean(env.monetagZoneId && env.monetagPostbackSecret), verifyPostback: ({ signature }) => verifyMonetagSecret(signature, env.monetagPostbackSecret) },
  adsgram: { id: "adsgram", name: "AdsGram", configured: Boolean(env.adsgramBlockId && env.adsgramPostbackSecret), verifyPostback: hmacVerifier(env.adsgramPostbackSecret) },
  direct_sponsor: { id: "direct_sponsor", name: "Direct sponsor", configured: Boolean(env.directSponsorPostbackSecret), verifyPostback: hmacVerifier(env.directSponsorPostbackSecret) },
  offerwall: { id: "offerwall", name: "Offerwall", configured: Boolean(env.offerwallPostbackSecret), verifyPostback: hmacVerifier(env.offerwallPostbackSecret) },
};
export const AD_REWARD_POINTS = 15;
export const AD_COOLDOWN_SECONDS = 60;
export const AD_DAILY_CAP = 30;
