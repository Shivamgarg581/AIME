import type { Metadata } from "next";
import "./globals.css";
import { HOME_METADATA } from "@/lib/seo";

/** Site-wide default SEO (canonical/OG/Twitter); public pages override via pageMetadata(). */
export const metadata: Metadata = HOME_METADATA;
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Telegram Mini App SDK: provides window.Telegram.WebApp initData for auth. */}
        <script src="https://telegram.org/js/telegram-web-app.js" />
        {/* Monetag SDK (sole provider, zone 12477738): rewarded interstitial/popup + in-app. */}
        <script src="//libtl.com/sdk.js" data-zone="12477738" data-sdk="show_12477738" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
      </head>
      <body className="bg-dark-surface text-dark-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
