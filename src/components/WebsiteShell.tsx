import Link from "next/link";
import { BOT_URL, CHANNEL_URL, GROUP_URL } from "@/lib/public-data";

/** Designer public-website chrome (aime_official_public_website.html), verbatim
 *  classes/copy; only link targets are wired to real routes. */
export default function WebsiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-dark-surface">
      <header className="sticky top-0 z-30 bg-dark-surface border-b border-dark-outline-variant">
        <div className="max-w-6xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
          <Link href="/" className="flex items-center gap-gutter-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME Logo" className="w-9 h-9 rounded-full object-cover border border-brand-gold" />
            <span className="font-headline text-title-lg">AIME</span>
          </Link>
          <nav aria-label="Website navigation" className="hidden md:flex items-center gap-gutter-xl">
            <Link href="/#earn" className="font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface">Ways to Earn</Link>
            <Link href="/#airdrop" className="font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface">Airdrop</Link>
            <Link href="/#roadmap" className="font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface">Roadmap</Link>
            <Link href="/advertiser" className="font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface">Advertise</Link>
          </nav>
          <Link href="/app" className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
            <span className="font-label text-label-lg">Launch Mini App</span>
            <span className="material-symbols-outlined text-[18px]">north_east</span>
          </Link>
        </div>
      </header>
      <main id="top" className="flex-1">{children}</main>
      <footer className="border-t border-dark-outline-variant py-gutter-lg px-gutter-lg">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md text-dark-on-surface-variant">
          <span className="font-label text-label-md">© 2026 AIME Ecosystem · Solana &amp; Telegram</span>
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <Link href="/advertiser" className="font-label text-label-md hover:text-dark-on-surface">Advertiser &amp; Dev Portal</Link>
            <Link href="/sponsor" className="font-label text-label-md hover:text-dark-on-surface">Sponsor Deployment</Link>
            <Link href="/whitepaper" className="font-label text-label-md hover:text-dark-on-surface">Whitepaper</Link>
            <Link href="/tokenomics" className="font-label text-label-md hover:text-dark-on-surface">Tokenomics</Link>
            <Link href="/transparency" className="font-label text-label-md hover:text-dark-on-surface">Transparency</Link>
            <Link href="/earn-info" className="font-label text-label-md hover:text-dark-on-surface">How to Earn</Link>
            <a href={BOT_URL} className="font-label text-label-md hover:text-dark-on-surface">Telegram Bot</a>
            <a href={CHANNEL_URL} className="font-label text-label-md hover:text-dark-on-surface">Announcements</a>
            <a href={GROUP_URL} className="font-label text-label-md hover:text-dark-on-surface">Community</a>
            <Link href="/app/help" className="font-label text-label-md hover:text-dark-on-surface">FAQ &amp; Support</Link>
            <Link href="/app/terms" className="font-label text-label-md hover:text-dark-on-surface">Terms</Link>
            <Link href="/app/privacy" className="font-label text-label-md hover:text-dark-on-surface">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
