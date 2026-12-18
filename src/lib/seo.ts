import type { Metadata } from "next";

/** Canonical public origin (official website; see token-config/marketing). */
export const SITE_URL = "https://aimecrypto.vercel.app";
export const SITE_NAME = "AIME";
export const OG_IMAGE = {
  url: "/designer/aime-description-640x360.png",
  width: 640,
  height: 360,
  alt: "AIME — Telegram rewards and Solana ecosystem",
} as const;

/** Public, indexable routes only. Mini App (/app), admin and API stay out. */
export const PUBLIC_ROUTES = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/tokenomics", changeFrequency: "monthly", priority: 0.9 },
  { path: "/whitepaper", changeFrequency: "monthly", priority: 0.9 },
  { path: "/earn-info", changeFrequency: "monthly", priority: 0.8 },
  { path: "/transparency", changeFrequency: "weekly", priority: 0.8 },
  { path: "/advertiser", changeFrequency: "monthly", priority: 0.6 },
  { path: "/sponsor", changeFrequency: "monthly", priority: 0.5 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
] as const;

/**
 * Shared SEO metadata: canonical + OpenGraph + Twitter card for every
 * public page. Copy must stay honest: points are separate from $AIME,
 * no liquidity/market price yet, no earning is guaranteed.
 */
export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = `${SITE_URL}${input.path === "/" ? "" : input.path}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: input.title },
    description: input.description,
    applicationName: SITE_NAME,
    keywords: [
      "AIME", "$AIME", "AIME Points", "Telegram rewards", "Telegram Mini App",
      "Solana", "Token-2022", "airdrop", "tokenomics", "whitepaper",
    ],
    alternates: { canonical: input.path },
    robots: { index: true, follow: true },
    icons: {
      icon: "/designer/aime-coin.png",
      apple: "/designer/aime-coin.png",
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      title: input.title,
      description: input.description,
      url,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [OG_IMAGE.url],
    },
  };
}

export const HOME_METADATA = pageMetadata({
  title: "AIME — Rewards & Airdrop Ecosystem",
  description:
    "Earn AIME Points from tasks, games, referrals and voluntary rewarded ads in Telegram. Points are separate from the $AIME token on Solana; rewards depend on real settled revenue and no earning is guaranteed.",
  path: "/",
});
