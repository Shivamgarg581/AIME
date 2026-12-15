import crypto from "node:crypto";
import { env } from "../env";
import { validBlockId } from "./adsgram";

/**
 * Ad providers. AdsGram is primary; Monetag (zone 12495556) is the
 * second network, tried when AdsGram has no fill.
 * Rewards credit ONLY from verified server callbacks matched to a
 * pending ad intent (see src/lib/ads/adsgram.ts). No simulated rewards.
 */
export type AdProviderId = "adsgram" | "monetag" | "direct_sponsor" | "offerwall";
export interface AdProvider {
  id: AdProviderId; name: string; configured: boolean;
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
  // AdsGram Reward URL is a GET with userid + our secret (no HMAC);
  // verification lives in decideAdsgramCallback + pending-intent match.
  adsgram: {
    id: "adsgram", name: "AdsGram",
    configured: Boolean(validBlockId("reward", env.adsgramRewardBlockId) && env.adsgramPostbackSecret),
    verifyPostback: () => false,
  },
  // Monetag postback (valued event + secret + pending-intent ymid);
  // verification lives in decideMonetagCallback.
  monetag: {
    id: "monetag", name: "Monetag",
    configured: Boolean(/^\d+$/.test(env.monetagZoneId) && env.monetagPostbackSecret),
    verifyPostback: () => false,
  },
  direct_sponsor: { id: "direct_sponsor", name: "Direct sponsor", configured: Boolean(env.directSponsorPostbackSecret), verifyPostback: hmacVerifier(env.directSponsorPostbackSecret) },
  offerwall: { id: "offerwall", name: "Offerwall", configured: Boolean(env.offerwallPostbackSecret), verifyPostback: hmacVerifier(env.offerwallPostbackSecret) },
};
export const AD_REWARD_POINTS = 15;
export const AD_COOLDOWN_SECONDS = 60;
export const AD_DAILY_CAP = 30;
