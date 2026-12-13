import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AIME — Rewards & Airdrop Ecosystem", description: "Earn AIME Points from tasks, games and referrals. Points are separate from the $AIME token. Rewards depend on real settled revenue — no earning is guaranteed." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const monetagZoneId = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  return (
    <html lang="en" className="dark">
      <head>
        {/* Telegram Mini App SDK: provides window.Telegram.WebApp initData for auth. */}
        <script src="https://telegram.org/js/telegram-web-app.js" />
        {/* Monetag rewarded-ads SDK: only rendered when zone id configured. */}
        {monetagZoneId && (
          <script src="//libtl.com/sdk.js" data-zone={monetagZoneId} data-sdk={`show_${monetagZoneId}`} async />
        )}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
      </head>
      <body className="bg-dark-surface text-dark-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
