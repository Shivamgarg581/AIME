"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { backFallbackFor } from "@/lib/back-nav";
import { useCallback, useEffect, useState } from "react";
import TelegramInit from "./TelegramInit";
import { AdsgramInterstitial, MonetagInApp, PendingAdRewardTracker } from "./AdReward";

/**
 * Designer Mini App shell — header + bottom navigation applied exactly as in
 * aime_home_dashboard.html (Shared Header / Shared Bottom Navigation).
 * Mock values bind to real data: streak chip = real check-in streak from
 * /api/home, notification dot only when unread notifications exist.
 * Onboarding renders bare (designer splash is a full-screen flow).
 */
const TABS = [
  { href: "/app", label: "Home", icon: "home" },
  { href: "/app/earn", label: "Earn", icon: "bolt" },
  { href: "/app/play", label: "Play", icon: "sports_esports" },
  { href: "/app/airdrop", label: "Airdrop", icon: "rocket_launch" },
  { href: "/app/profile", label: "Profile", icon: "person" },
];

export default function MiniAppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const backFallback = backFallbackFor(path);
  const [streak, setStreak] = useState(0);
  const [unread, setUnread] = useState(0);

  const load = useCallback(() => {
    fetch("/api/home").then((r) => r.json()).then((j) => {
      if (j?.ok) { setStreak(Number(j.streak || 0)); setUnread(Number(j.unreadNotifications || 0)); }
    }).catch(() => { /* zero-state until signed in */ });
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("aime:auth", load);
    window.addEventListener("aime:checkin", load);
    return () => { window.removeEventListener("aime:auth", load); window.removeEventListener("aime:checkin", load); };
  }, [load]);

  if (path === "/app/onboarding") {
    return <div style={{ paddingTop: "var(--tg-safe-top)", paddingBottom: "var(--tg-safe-bottom)" }}>
      <TelegramInit />{children}
    </div>;
  }

  const isActive = (href: string) => href === "/app" ? path === "/app" : path.startsWith(href);

  return <div className="min-h-screen max-w-[430px] mx-auto flex flex-col bg-light-surface dark:bg-dark-surface relative"
    style={{ paddingTop: "var(--tg-safe-top)" }}>
    {/* Shared Header (designer) */}
    <header className="sticky top-0 z-20 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
      <div className="flex items-center gap-gutter-sm">
        <Link href="/app" aria-label="AIME home" className="w-8 h-8 rounded-md bg-brand-violet flex items-center justify-center">
          <svg className="w-5 h-5 text-light-on-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3L4 20h4.5l1.5-3.5h4l1.5 3.5H20L12 3z"></path>
            <path d="M10.8 13l1.2-3 1.2 3h-2.4z"></path>
          </svg>
        </Link>
        <div className="flex items-center gap-gutter-xs">
          <Link href="/app" className="font-headline text-title-lg tracking-tight">AIME</Link>
          <span className="px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container-high text-dark-primary">
            <span className="font-label text-label-sm">SEASON 1</span>
          </span>
        </div>
      </div>
      <div className="flex items-center gap-gutter-sm">
        <Link href="/app/earn" aria-label={`Daily streak ${streak} days`}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant">
          <span className="material-symbols-outlined text-[16px] text-brand-gold" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">local_fire_department</span>
          <span className="font-label text-label-md tabular-nums">{streak}d</span>
        </Link>
        <Link href="/app/notifications" aria-label="Open notifications"
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant">
          <span className="material-symbols-outlined text-[20px]">notifications</span>
          {unread > 0 && <span role="status" aria-label="Unread notifications" className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-lime"></span>}
        </Link>
      </div>
    </header>
    <TelegramInit />
    <AdsgramInterstitial /><MonetagInApp /><PendingAdRewardTracker />
    <main className="flex-1 px-page-margin pt-gutter-lg pb-24 flex flex-col gap-gutter-lg">
      {backFallback && (
        <button type="button" aria-label={backFallback.label}
          onClick={() => { if (window.history.length > 1) router.back(); else router.push(backFallback.href); }}
          className="self-start inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
      )}
      {children}
    </main>
    {/* Shared Bottom Navigation (designer) */}
    <nav aria-label="Primary navigation" className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 bg-dark-surface-container-lowest border-t border-dark-outline-variant px-gutter-sm py-gutter-sm"
      style={{ paddingBottom: "calc(var(--tg-safe-bottom) + 8px)" }}>
      <div className="grid grid-cols-5 items-center">
        {TABS.map((t) => {
          const active = isActive(t.href);
          if (t.href === "/app/play") return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className="flex flex-col items-center gap-1 -mt-4">
              <span className={`w-12 h-12 rounded-2xl bg-dark-surface-container-high border flex items-center justify-center shadow-sm ${active ? "border-brand-lime text-brand-lime" : "border-dark-outline-variant text-dark-on-surface"}`}>
                <span className="material-symbols-outlined text-[24px]" style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}>{t.icon}</span>
              </span>
              <span className={`font-label text-label-sm ${active ? "text-brand-lime" : "text-dark-on-surface-variant"}`}>{t.label}</span>
            </Link>);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 py-1 ${active ? "text-brand-lime" : "text-dark-on-surface-variant hover:text-dark-on-surface"}`}>
              <span className="material-symbols-outlined text-[22px]" style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}>{t.icon}</span>
              <span className="font-label text-label-sm">{t.label}</span>
            </Link>);
        })}
      </div>
    </nav>
  </div>;
}
