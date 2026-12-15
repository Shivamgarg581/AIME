"use client";
/**
 * Profile & Referrals — designer layout from aime_profile_referrals.html
 * combining the existing profile + referrals functionality, bound to
 * real data (/api/me + /api/me/stats): identity, level, global rank,
 * referral counts/earnings, real invite link + QR + Telegram share,
 * achievements progress and points history. Mock identity/stats are
 * replaced with real values or zero states.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useApi } from "@/components/ui";
import QrCode from "@/components/QrCode";
import { DesignerNotice, fmt } from "@/components/designer";
import { AdBanner } from "@/components/AdReward";

const ACH_ICONS = ["emoji_events", "local_fire_department", "sports_esports", "lock"];
const ACH_COLORS = ["border-brand-gold/40 text-brand-gold", "border-brand-violet/40 text-brand-violet", "border-brand-lime/40 text-brand-lime", "border-dark-outline-variant text-dark-on-surface-variant"];
const MENU_LINKS: [string, string][] = [
  ["/app/referrals", "Referrals"], ["/app/achievements", "Achievements"],
  ["/app/leaderboard", "Leaderboard"], ["/app/community", "Community"],
  ["/app/notifications", "Notifications"], ["/app/wallet", "Wallet & Claim"],
  ["/app/settings", "Settings"], ["/app/roadmap", "Roadmap"], ["/app/help", "Help & support"],
];

export default function ProfileReferrals() {
  const me = useApi<any>("/api/me");
  const stats = useApi<any>("/api/me/stats");
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [language, setLanguage] = useState("English");
  useEffect(() => {
    const saved = window.localStorage?.getItem("aime-language");
    if (saved) setLanguage(saved);
  }, []);

  const u = me.data?.user;
  const code = u?.referral_code ?? "";
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const app = process.env.NEXT_PUBLIC_TELEGRAM_MINI_APP_SHORT_NAME ?? "app";
  const link = code
    ? bot ? `https://t.me/${bot}/${app}?startapp=ref_${code}`
      : typeof window !== "undefined" ? `${window.location.origin}/app?ref=${code}` : ""
    : "";
  const achievements: any[] = stats.data?.achievements ?? [];
  const featured = achievements.slice(0, 4);

  async function copyLink() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setShowQr(true); }
  }
  function cycleLanguage() {
    const next = language === "English" ? "Hindi" : "English";
    setLanguage(next);
    window.localStorage?.setItem("aime-language", next);
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {(me.error || stats.error) && <DesignerNotice message={me.error ?? stats.error} />}

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex items-center gap-gutter-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/designer/avatar-placeholder.png" alt="" className="w-16 h-16 rounded-2xl object-cover border border-brand-violet shrink-0" />
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex items-center gap-gutter-xs">
            <h1 className="font-headline text-headline-md">{u?.username ? `@${u.username}` : u?.first_name ?? "AIME user"}</h1>
            {stats.data?.walletVerified && (
              <span className="material-symbols-outlined text-brand-cyan text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
            )}
          </div>
          <span className="font-body text-body-md text-dark-on-surface-variant">
            Rank: {me.data?.level?.current?.name ?? "Explorer"}
            {stats.data?.globalRank ? ` · Global #${fmt(stats.data.globalRank)}` : " · Global —"}
            {` · ${fmt(u?.points_balance)} verified pts · ${fmt(u?.pending_points)} pending`}
          </span>
          <div className="flex items-center gap-gutter-sm pt-1">
            <span className="px-gutter-sm py-0.5 rounded-full bg-brand-violet/20 text-dark-primary">
              <span className="font-label text-label-sm">Genesis Member</span>
            </span>
            {code && <span className="font-label text-label-sm text-dark-on-surface-variant">Code: {code}</span>}
          </div>
        </div>
      </section>

      <AdBanner slot="profile" />

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-lg">Invite Friends</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">Earn up to +500 PTS per verified referral</p>
          </div>
          <span className="material-symbols-outlined text-brand-gold text-[26px]">card_giftcard</span>
        </div>
        <div className="grid grid-cols-3 gap-gutter-sm">
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
            <span className="font-title text-title-md tabular-nums block">{fmt(stats.data?.referrals?.invited)}</span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Invited</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
            <span className="font-title text-title-md text-success tabular-nums block">{fmt(stats.data?.referrals?.verified)}</span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Verified</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
            <span className="font-title text-title-md text-brand-gold tabular-nums block">{fmt(stats.data?.referrals?.earnedPoints)}</span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Earned PTS</span>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button type="button" onClick={copyLink} disabled={!link}
            className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container disabled:opacity-60">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">share</span>
            <span className="font-label text-label-lg">{copied ? "Link Copied" : "Copy Invite Link"}</span>
          </button>
          <button type="button" aria-label="Show referral QR code" aria-pressed={showQr} onClick={() => setShowQr((v) => !v)}
            className="w-11 h-11 rounded-full bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">qr_code_2</span>
          </button>
        </div>
        {showQr && link && (
          <div className="flex flex-col items-center gap-gutter-sm">
            <QrCode value={link} />
            <p className="break-all text-center font-mono text-mono-sm text-brand-cyan">{link}</p>
          </div>
        )}
        {link && (
          <a className="text-center font-label text-label-md text-brand-cyan"
            href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Join AIME and earn points from tasks and games")}`}
            target="_blank" rel="noreferrer">Share on Telegram</a>
        )}
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Rewards only for genuine friends who complete a qualifying activity. Fake/self referrals are rejected.
        </p>
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg">Achievements</h2>
          <span className="font-label text-label-md text-dark-on-surface-variant tabular-nums">
            {fmt(stats.data?.achievementsUnlocked)} / {achievements.length || 12} Unlocked
          </span>
        </div>
        <div className="grid grid-cols-4 gap-gutter-sm">
          {(featured.length ? featured : [null, null, null, null]).map((a: any, i: number) => (
            <Link key={a?.id ?? i} href="/app/achievements"
              className={`rounded-xl bg-dark-surface-container border p-gutter-sm flex flex-col items-center gap-1 text-center ${a?.unlocked ? ACH_COLORS[i] : "border-dark-outline-variant text-dark-on-surface-variant"}`}>
              <span className="material-symbols-outlined text-[22px]" style={a?.unlocked ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                {a?.unlocked ? ACH_ICONS[i] : "lock"}
              </span>
              <span className="font-label text-label-sm">{a?.name ?? "Locked"}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
        <button type="button" onClick={cycleLanguage} className="w-full p-gutter-md flex items-center justify-between text-left">
          <span className="flex items-center gap-gutter-md">
            <span className="material-symbols-outlined text-dark-on-surface-variant text-[20px]">language</span>
            <span className="font-body text-body-md">Language</span>
          </span>
          <span className="font-label text-label-md text-dark-on-surface-variant">{language}</span>
        </button>
        <Link href="/app/settings" className="p-gutter-md flex items-center justify-between">
          <span className="flex items-center gap-gutter-md">
            <span className="material-symbols-outlined text-dark-on-surface-variant text-[20px]">dark_mode</span>
            <span className="font-body text-body-md">Theme</span>
          </span>
          <span className="font-label text-label-md text-dark-on-surface-variant">Obsidian Dark</span>
        </Link>
        <Link href="/app/help" className="p-gutter-md flex items-center justify-between">
          <span className="flex items-center gap-gutter-md">
            <span className="material-symbols-outlined text-dark-on-surface-variant text-[20px]">help</span>
            <span className="font-body text-body-md">Help &amp; Transparency FAQ</span>
          </span>
          <span className="material-symbols-outlined text-dark-on-surface-variant text-[18px]">chevron_right</span>
        </Link>
      </section>

      <div className="grid grid-cols-3 gap-gutter-sm">
        {MENU_LINKS.map(([href, t]) => (
          <Link key={href} href={href} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
            <span className="font-label text-label-md">{t}</span>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg">Points History</h2>
        {(me.data?.ledger ?? []).length === 0 ? (
          <p className="font-body text-body-md text-dark-on-surface-variant">Nothing yet.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {me.data.ledger.map((l: any) => (
              <li key={l.id} className="flex justify-between font-body text-body-md">
                <span>{l.reason} <span className="text-dark-on-surface-variant">({l.status})</span></span>
                <span className="tabular-nums">{l.amount_points > 0 ? "+" : ""}{fmt(l.amount_points)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
