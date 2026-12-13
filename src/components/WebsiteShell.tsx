import Link from "next/link";
import { BOT_URL } from "@/lib/public-data";

const links = [
  { href: "/#earn", label: "Earn" },
  { href: "/#airdrop", label: "Airdrop" },
  { href: "/tokenomics", label: "Tokenomics" },
  { href: "/transparency", label: "Transparency" },
];

export default function WebsiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-dark-surface text-dark-on-surface">
      <a href="#main-content" className="aime-skip-link">Skip to content</a>
      <header className="aime-site-header sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link href="/" aria-label="AIME homepage" className="flex shrink-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="" width="44" height="44" className="h-11 w-11 rounded-2xl object-cover ring-1 ring-brand-violet/40" />
            <span className="font-headline text-xl font-bold tracking-tight">AIME<span className="text-brand-lime">.</span></span>
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
            {links.map(link=><Link href={link.href} key={link.href} className="text-sm font-semibold text-dark-on-surface-variant transition-colors hover:text-brand-lime">{link.label}</Link>)}
          </nav>
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="aime-primary-button shrink-0 !px-4 !py-3 !text-xs sm:!px-5 sm:!text-sm">
            Open AIME <span className="material-symbols-outlined text-[17px]" aria-hidden="true">arrow_outward</span>
          </a>
        </div>
        <nav aria-label="Mobile navigation" className="aime-mobile-nav flex gap-5 overflow-x-auto px-5 pb-3 md:hidden">
          {links.map(link=><Link href={link.href} key={link.href} className="whitespace-nowrap text-xs font-semibold text-dark-on-surface-variant hover:text-brand-lime">{link.label}</Link>)}
        </nav>
      </header>
      <main id="main-content">{children}</main>
      <footer className="border-t border-white/10 bg-[#100F17] px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 md:flex-row md:items-center md:justify-between">
          <div>
            <Link href="/" className="font-headline text-2xl font-bold">AIME<span className="text-brand-lime">.</span></Link>
            <p className="mt-2 max-w-md text-sm leading-6 text-dark-on-surface-variant">A community-powered rewards ecosystem. Points are not tokens. No guaranteed payouts or trading price.</p>
            <p className="mt-3 text-xs text-dark-on-surface-variant">© 2026 AIME Ecosystem · Solana Mainnet</p>
          </div>
          <nav aria-label="Footer navigation" className="flex max-w-xl flex-wrap gap-x-5 gap-y-3 text-sm text-dark-on-surface-variant">
            <Link href="/tokenomics" className="hover:text-white">Tokenomics</Link>
            <Link href="/transparency" className="hover:text-white">Transparency</Link>
            <Link href="/earn-info" className="hover:text-white">How to earn</Link>
            <Link href="/sponsor" className="hover:text-white">Launch archive</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">Telegram</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
