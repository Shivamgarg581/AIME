"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SetupNotice, postJson } from "@/components/ui";
import { AdBanner } from "@/components/AdReward";
import AdvancedHub from "@/components/AdvancedHub";

/**
 * Designer home dashboard (aime_home_dashboard.html) applied exactly:
 * greeting + level bar, points hero with earnings period tabs + daily
 * check-in CTA, quick actions, Season 1 progress card, recommended tasks,
 * toast. Header/bottom nav live in MiniAppShell. All mock numbers/names are
 * bound to real /api/home data (zero-state when empty/signed out).
 */
type Period = "today" | "week" | "month";
const PERIOD_TABS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" }, { id: "week", label: "7 Days" }, { id: "month", label: "30 Days" },
];
const TASK_ICONS: Record<string, string> = {
  ad: "campaign", sponsored: "campaign", quiz: "quiz", lesson: "menu_book",
  survey: "poll", community: "groups", referral: "group_add", engagement: "bolt", game: "sports_esports",
};
const fmt = (n: number) => Number(n || 0).toLocaleString();

export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>("today");
  const [toast, setToast] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [photo, setPhoto] = useState("/designer/avatar-placeholder.png");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2400);
  }, []);

  const load = useCallback(() => {
    fetch("/api/home").then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { setData(j); setError(null); setErrorCode(null); }
      else { setError(j.message ?? `Request failed (${r.status})`); setErrorCode(j.code ?? null); }
    }).catch(() => { setError("Network error"); setErrorCode(null); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const tgUser = (window as any).Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser?.photo_url) setPhoto(tgUser.photo_url);
    load();
    window.addEventListener("aime:auth", load);
    return () => window.removeEventListener("aime:auth", load);
  }, [load]);

  // First run (signed in, welcome not claimed) or signed out with no prior
  // onboarding decision -> designer splash/onboarding. Skip/complete sets the
  // flag, so this never loops and never blocks Telegram auto-auth.
  useEffect(() => {
    if (loading) return;
    const decided = localStorage.getItem("aime-onboarded") === "1";
    if (data?.welcomeClaimed) { localStorage.setItem("aime-onboarded", "1"); return; }
    if (!decided && (data || errorCode === "unauthorized")) router.replace("/app/onboarding");
  }, [loading, data, errorCode, router]);

  const u = data?.user ?? {};
  const level = data?.level ?? { current: { level: 1, name: "Explorer", minPoints: 0 }, next: { level: 2, name: "Builder", minPoints: 500 }, progressBps: 0 };
  const points = Number(u.points_balance || 0);
  const pending = Number(u.pending_points || 0);
  const periods = data?.periods ?? { today: 0, yesterday: 0, week: 0, month: 0, weekCredits: 0 };
  const periodAmount = periods[period];
  const periodNote = period === "today"
    ? (periods.yesterday > 0
        ? `${periods.today >= periods.yesterday ? "+" : ""}${Math.round(((periods.today - periods.yesterday) / periods.yesterday) * 100)}% vs yesterday`
        : periods.today > 0 ? "First points today" : "No points yet today")
    : period === "week"
      ? (periods.weekCredits > 0 ? `${periods.weekCredits} credit${periods.weekCredits === 1 ? "" : "s"} this week` : "No points yet this week")
      : (data?.streak > 0 ? `${data.streak}d streak` : "Start your streak today");
  const checkedToday = Boolean(data?.checkedToday);
  const milestones = data?.milestones ?? { done: 0, total: 5 };
  const seasonName = data?.season?.name
    ? (data.season.slug === "genesis" ? "Season 1: Genesis Spark" : data.season.name)
    : "Season 1: Genesis Spark";
  const eligibility = !data ? "Eligibility: Sign in with Telegram to start"
    : milestones.done >= milestones.total
      ? `Eligibility: Qualified · ${data.reserveActive ? "Revenue reserve active" : "Reserve builds from settled revenue"}`
      : `Eligibility: In progress · ${data.season?.status === "active" ? "Season active" : "Season planned"}`;
  const recommended: any[] = data?.recommended ?? [];

  async function claimDaily() {
    if (claiming || checkedToday || !data) return;
    setClaiming(true);
    const { json } = await postJson("/api/checkin", {});
    setClaiming(false);
    if (json.ok) {
      const awarded = Number(json.result?.points_awarded || 0);
      showToast(awarded > 0 ? `+${fmt(awarded)} AIME Points credited!` : "Daily Check-in Claimed");
      window.dispatchEvent(new Event("aime:checkin"));
      load();
    } else showToast(json.message ?? "Check-in failed. Try again.");
  }

  if (loading) return <div className="animate-pulse flex flex-col gap-gutter-lg" aria-label="Loading">
    <div className="h-11 rounded-xl bg-dark-surface-container" />
    <div className="h-52 rounded-2xl bg-dark-surface-container" />
    <div className="h-20 rounded-xl bg-dark-surface-container" />
    <div className="h-28 rounded-xl bg-dark-surface-container" />
  </div>;

  return <>
    {error && <SetupNotice message={errorCode === "unauthorized"
      ? "Open AIME inside Telegram to sign in automatically and see your real points. Nothing is simulated."
      : error} />}

    {/* User Greeting & Level Bar */}
    <section className="flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={u.username ? `@${u.username} avatar` : "Avatar"} className="w-11 h-11 rounded-full object-cover border border-brand-violet" />
        <div className="flex flex-col">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Welcome back{u.username ? `, @${u.username}` : u.first_name ? `, ${u.first_name}` : ""}
          </span>
          <div className="flex items-center gap-gutter-xs">
            <span className="font-title text-title-md">{level.current.name} · Lv. {level.current.level}</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-end gap-gutter-xs">
        <span className="font-label text-label-sm text-dark-primary tabular-nums">
          {fmt(points)}{level.next ? ` / ${fmt(level.next.minPoints)}` : ""} XP
        </span>
        <div className="w-24 h-1.5 rounded-full bg-dark-surface-container-high overflow-hidden">
          <div className="h-full rounded-full bg-brand-violet" style={{ width: `${Math.min(100, (level.progressBps || 0) / 100)}%` }}></div>
        </div>
      </div>
    </section>

    {/* Hero AIME Points Balance Card */}
    <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <span className="font-label text-label-md text-dark-on-surface-variant">Total AIME Points</span>
            <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-success/15 text-success">
              <span className="font-label text-label-sm">Verified</span>
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-headline text-display-lg-mobile text-dark-on-surface tabular-nums">{fmt(points)}</span>
            <span className="font-title text-title-md text-brand-gold">PTS</span>
          </div>
          <span className="font-label text-label-md text-dark-on-surface-variant">Future $AIME on Solana · Pre-launch Season 1</span>
          {pending > 0 && <span className="font-label text-label-md text-dark-on-surface-variant">Pending verification: {fmt(pending)} PTS</span>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/designer/aime-coin.png" alt="AIME Coin" className="w-16 h-16 rounded-full object-cover border border-brand-gold coin-float shrink-0" />
      </div>

      {/* Earnings Period Tabs */}
      <div className="flex flex-col gap-gutter-sm">
        <div role="tablist" aria-label="Earnings summary" className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-full bg-dark-surface-container-low border border-dark-outline-variant">
          {PERIOD_TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={period === t.id} onClick={() => setPeriod(t.id)}
              className={`py-1.5 px-gutter-sm rounded-full transition-colors duration-state-change ${period === t.id ? "bg-dark-surface-container-high text-dark-on-surface" : "text-dark-on-surface-variant"}`}>
              <span className="font-label text-label-md">{t.label}</span>
            </button>))}
        </div>
        <div className="flex items-center justify-between px-gutter-sm pt-gutter-xs">
          <span className="font-title text-title-md text-brand-lime tabular-nums">+{fmt(periodAmount)} PTS</span>
          <span className="font-label text-label-md text-dark-on-surface-variant">{periodNote}</span>
        </div>
      </div>

      {/* Daily Claim CTA */}
      <button type="button" onClick={claimDaily} disabled={!data || checkedToday || claiming}
        className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container hover:opacity-90 active:scale-95 transition-transform duration-state-change ${checkedToday || !data ? "opacity-40 pointer-events-none" : ""}`}>
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">redeem</span>
        <span className="font-label text-label-lg tabular-nums">
          {checkedToday ? "Daily Check-in Claimed" : data ? `Claim Daily Check-in (+${fmt(data.checkinReward)} PTS)` : "Claim Daily Check-in"}
        </span>
      </button>
    </section>

    {/* Quick Actions Grid */}
    <section className="grid grid-cols-4 gap-gutter-sm">
      {[
        { href: "/app/earn", icon: "play_circle", label: "Watch Ad", color: "text-brand-lime" },
        { href: "/app/earn", icon: "task_alt", label: "Tasks", color: "text-dark-primary" },
        { href: "/app/play", icon: "sports_esports", label: "Arcade", color: "text-brand-cyan" },
        { href: "/app/referrals", icon: "group_add", label: "Invite", color: "text-brand-gold" },
      ].map((a) => (
        <Link key={a.label} href={a.href} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col items-center gap-gutter-xs text-center hover:bg-dark-surface-container-high transition-colors duration-state-change">
          <span className={`material-symbols-outlined text-[22px] ${a.color}`}>{a.icon}</span>
          <span className="font-label text-label-md">{a.label}</span>
        </Link>))}
    </section>

    <AdBanner slot="home" />

    {/* Announcement (only when a real published announcement exists) */}
    {data?.announcement && (
      <Link href="/app/notifications" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md hover:bg-dark-surface-container-high transition-colors duration-state-change">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[22px] text-brand-gold" style={{ fontVariationSettings: "'FILL' 1" }}>campaign</span>
            <h2 className="font-title text-title-md">{data.announcement.title}</h2>
          </div>
          <span className="material-symbols-outlined text-[18px] text-dark-on-surface-variant">chevron_right</span>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">{data.announcement.body}</p>
      </Link>)}

    {/* Airdrop Season 1 Progress Card */}
    <Link href="/app/airdrop" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md hover:bg-dark-surface-container-high transition-colors duration-state-change">
      <div className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[22px] text-dark-primary" style={{ fontVariationSettings: "'FILL' 1" }}>rocket_launch</span>
          <h2 className="font-title text-title-md">{seasonName}</h2>
        </div>
        <span className="font-label text-label-md text-brand-lime tabular-nums">{milestones.done} / {milestones.total} Milestones</span>
      </div>
      <div className="w-full h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
        <div className="h-full rounded-full bg-brand-violet" style={{ width: `${milestones.total ? (milestones.done / milestones.total) * 100 : 0}%` }}></div>
      </div>
      <div className="flex items-center justify-between text-dark-on-surface-variant">
        <span className="font-body text-body-md">{eligibility}</span>
        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
      </div>
    </Link>

    <AdvancedHub points={points} />

    {/* Recommended Tasks */}
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-title-lg">Recommended for you</h2>
        <Link href="/app/earn" className="font-label text-label-md text-dark-primary">View all</Link>
      </div>
      {recommended.length === 0 && (
        <article className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-lg bg-brand-violet/20 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-dark-primary text-[20px]">task_alt</span>
            </div>
            <div>
              <h3 className="font-title text-title-md">{data ? "No tasks available yet" : "Tasks unlock after sign-in"}</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                {data ? "New earning methods are added by admin without app updates." : "Open AIME inside Telegram to see real tasks and points."}
              </p>
            </div>
          </div>
          <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-dark-outline-variant">
            <span className="font-label text-label-md text-dark-on-surface-variant">Verified points only</span>
            <Link href="/app/earn" className="px-gutter-lg py-gutter-xs rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
              <span className="font-label text-label-md">Start</span>
            </Link>
          </footer>
        </article>)}
      {recommended.map((t, i) => (
        <article key={t.id} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${i === 0 ? "bg-brand-violet/20" : "bg-brand-cyan/15"}`}>
                <span className={`material-symbols-outlined text-[20px] ${i === 0 ? "text-dark-primary" : "text-brand-cyan"}`}>{TASK_ICONS[t.type] ?? "task_alt"}</span>
              </div>
              <div>
                <h3 className="font-title text-title-md">{t.title}</h3>
                <p className="font-body text-body-md text-dark-on-surface-variant">{t.description}</p>
              </div>
            </div>
            <span className="font-label text-label-md text-brand-gold tabular-nums whitespace-nowrap">+{fmt(t.points)} PTS</span>
          </header>
          <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-dark-outline-variant">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              {t.sponsor ? `Sponsored · ${t.sponsor}` : t.estimated_minutes ? `~${t.estimated_minutes} min · ` : ""}
              {t.sponsor ? "" : t.verification === "review" ? "Reviewed verification" : "Auto-verified"}
            </span>
            <Link href="/app/earn"
              className={`px-gutter-lg py-gutter-xs rounded-full ${i === 0 ? "bg-dark-secondary-container text-dark-on-secondary-container" : "bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant"}`}>
              <span className="font-label text-label-md">{t.type === "ad" || t.sponsor ? "Watch" : "Start"}</span>
            </Link>
          </footer>
        </article>))}
    </section>

    {/* Toast Feedback */}
    {toast && <div role="status" className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 px-gutter-lg py-gutter-sm rounded-full bg-dark-inverse-surface text-dark-inverse-on-surface border border-dark-outline-variant">
      <span className="font-label text-label-md">{toast}</span>
    </div>}
  </>;
}
