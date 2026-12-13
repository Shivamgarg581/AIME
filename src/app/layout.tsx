import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://aimecrypto.vercel.app"),
  title: { default: "AIME — Telegram Rewards & Solana Ecosystem", template: "%s | AIME" },
  description: "AIME is a Telegram-first community on Solana. Earn verified points with quests, arcade games and voluntary rewarded ads. Explore official tokenomics and published Mainnet mint.",
  openGraph: {
    type: "website", title: "AIME — Build, Play & Earn Points",
    description: "Join the AIME rewards ecosystem. Verified quests, games and transparent community seasons.",
    images: [{ url: "/designer/aime-coin.png", width: 512, height: 512, alt: "AIME coin" }],
  },
  robots: { index: true, follow: true },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const monetagZoneId = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  return (
    <html lang="en" className="dark">
      <head>
        <script src="https://telegram.org/js/telegram-web-app.js" />
        {monetagZoneId && <script src="//libtl.com/sdk.js" data-zone={monetagZoneId} data-sdk={`show_${monetagZoneId}`} async />}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
      </head>
      <body className="bg-dark-surface text-dark-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
