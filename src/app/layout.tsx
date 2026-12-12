import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AIME — Rewards & Airdrop Ecosystem", description: "Earn AIME Points from tasks, games and referrals. Future revenue-funded airdrop. No guaranteed earnings." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
