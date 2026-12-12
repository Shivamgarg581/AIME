import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AIME — Rewards & Airdrop Ecosystem", description: "Earn AIME Points from tasks, games and referrals. Future revenue-funded airdrop. No guaranteed earnings." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
      </head>
      <body className="bg-dark-surface text-dark-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
