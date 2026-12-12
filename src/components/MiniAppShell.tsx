"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import TelegramInit from "./TelegramInit";
const TABS = [ { href: "/app", label: "Home", icon: "⌂" }, { href: "/app/earn", label: "Earn", icon: "◆" },
  { href: "/app/play", label: "Play", icon: "▶" }, { href: "/app/airdrop", label: "Airdrop", icon: "✦" },
  { href: "/app/profile", label: "Profile", icon: "●" } ];
export default function MiniAppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return <div className="mx-auto min-h-screen max-w-md pb-24" style={{ paddingTop: "var(--tg-safe-top)" }}>
    <header className="flex items-center justify-between px-4 py-3">
      <Link href="/app" className="text-xl font-black tracking-wide"><span className="grad-text">AIME</span></Link>
      <nav className="flex gap-3 text-xs text-white/70"><Link href="/app/notifications">Alerts</Link><Link href="/app/settings">Settings</Link><Link href="/">Website</Link></nav>
    </header>
    <TelegramInit />
    <main className="space-y-4 px-4 py-2">{children}</main>
    <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-md justify-around border-t border-white/10 bg-obsidian-900/95 py-2" style={{ paddingBottom: "calc(var(--tg-safe-bottom) + 8px)" }}>
      {TABS.map((t) => <Link key={t.href} href={t.href} className={`flex flex-col items-center text-xs ${path === t.href ? "text-aime-blue" : "text-white/60"}`}><span className="text-lg">{t.icon}</span>{t.label}</Link>)}
    </nav>
  </div>;
}
