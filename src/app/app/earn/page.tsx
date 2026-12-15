"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApi, postJson } from "@/components/ui";
import { AdBanner } from "@/components/AdReward";
import {
  fmt, fmtSigned, timeAgo, sourceLabel, CAT_STYLE,
  designerCategory, verificationLabel, DesignerState,
} from "@/components/earn/designer";

/**
 * Designer Earn Hub (aime_earn_hub.html) applied exactly; every value is
 * bound to real data (/api/tasks, /api/ledger, /api/ads/status) and every
 * control works: EN/हिं toggle (designer dictionary), search, sort, view
 * tabs, category chips, 23-category grid, daily check-in streak, task
 * cards, shortcuts and completion history.
 */
const I18N: Record<string, Record<string, string>> = {
  en: {
    earn_title: "Earn Hub", earn_subtitle: "No universal daily points cap · Verified & budget-backed",
    cat_badge: "23 Categories", policy_note: "Subject to verification, provider rules & active budgets",
    sort_rec: "Recommended", sort_high: "Highest PTS", sort_fast: "Fastest",
    tab_opp: "Opportunities", tab_cat: "23 Categories", tab_hist: "History",
    streak_title: "Daily Streak Calendar", streak_sub: "Log in daily to unlock higher multipliers",
    sc_ad: "Ad Center", sc_redeem: "Redeem Code", rec_title: "Recommended for You", rec_link: "Analytics →",
    empty_title: "No matching tasks found", empty_sub: "Try another keyword or reset your category filter.",
    empty_btn: "Reset Filters",
    cat_intro: "All 23 earning categories in the AIME ecosystem. Tap any category to open its tasks or flow.",
    hist_btn: "Open Full Points Ledger & Disputes",
    nav_home: "Home", nav_earn: "Earn", nav_play: "Play", nav_airdrop: "Airdrop", nav_profile: "Profile",
  },
  hi: {
    earn_title: "अर्न हब (Earn Hub)", earn_subtitle: "कोई दैनिक सीमा नहीं · सत्यापित कार्य और विज्ञापन",
    cat_badge: "23 श्रेणियाँ", policy_note: "सत्यापन, प्रदाता नियमों और सक्रिय बजट के अधीन",
    sort_rec: "अनुशंसित", sort_high: "सर्वाधिक PTS", sort_fast: "सबसे तेज़",
    tab_opp: "अवसर", tab_cat: "23 श्रेणियाँ", tab_hist: "इतिहास",
    streak_title: "दैनिक स्ट्रीक कैलेंडर", streak_sub: "उच्च गुणक अनलॉक करने के लिए रोज़ लॉग इन करें",
    sc_ad: "विज्ञापन केंद्र", sc_redeem: "कोड रिडीम", rec_title: "आपके लिए अनुशंसित", rec_link: "एनालिटिक्स →",
    empty_title: "कोई कार्य नहीं मिला", empty_sub: "अन्य कीवर्ड आज़माएँ या फ़िल्टर रीसेट करें।",
    empty_btn: "फ़िल्टर रीसेट करें",
    cat_intro: "AIME इकोसिस्टम की सभी 23 श्रेणियाँ। कार्य देखने के लिए किसी भी श्रेणी पर टैप करें।",
    hist_btn: "पूर्ण पॉइंट्स लेज़र और विवाद खोलें",
    nav_home: "होम", nav_earn: "अर्न", nav_play: "खेलें", nav_airdrop: "एयरड्रॉप", nav_profile: "प्रोफ़ाइल",
  },
};

const CHIPS: [string, string][] = [
  ["all", "All"], ["ads", "Ads"], ["offerwalls", "Offerwalls"], ["missions", "Missions"],
  ["surveys", "Surveys"], ["education", "Quizzes"], ["partners", "Testing"],
  ["community", "Content"], ["microtasks", "Microtasks"], ["seasonal", "Seasonal"],
];

/* The designer's 23 earning categories, verbatim (icon, colour, title, sub). */
const CATEGORIES_23: { icon: string; color: string; title: string; sub: string; href?: string; cat?: string }[] = [
  { icon: "smart_display", color: "text-brand-lime", title: "1. Rewarded Video", sub: "Monetag · Voluntary", href: "/app/earn/ads" },
  { icon: "campaign", color: "text-brand-cyan", title: "2. Sponsored Ads", sub: "Spotlights & banners", href: "/app/earn/ads" },
  { icon: "storefront", color: "text-dark-primary", title: "3. Offerwalls", sub: "App trials & quests", cat: "offerwalls" },
  { icon: "assignment", color: "text-brand-gold", title: "4. Surveys", sub: "Verified feedback", cat: "surveys" },
  { icon: "fact_check", color: "text-brand-cyan", title: "5. Microtasks", sub: "Quick proof tasks", cat: "microtasks" },
  { icon: "calendar_today", color: "text-brand-gold", title: "6. Daily Check-in", sub: "9-day streak ladder", cat: "all" },
  { icon: "today", color: "text-brand-lime", title: "7. Daily Missions", sub: "Reset every 24h", cat: "missions" },
  { icon: "date_range", color: "text-dark-primary", title: "8. Weekly Missions", sub: "5-task milestones", cat: "missions" },
  { icon: "workspace_premium", color: "text-brand-gold", title: "9. Monthly Missions", sub: "25-day consistency", cat: "missions" },
  { icon: "menu_book", color: "text-brand-cyan", title: "10. Educational", sub: "Web3 & safety guides", cat: "education" },
  { icon: "quiz", color: "text-brand-lime", title: "11. Quizzes", sub: "Pass-score rewards", cat: "education" },
  { icon: "science", color: "text-brand-cyan", title: "12. Product Testing", sub: "Devnet & beta UX", cat: "partners" },
  { icon: "handshake", color: "text-dark-primary", title: "13. Partner Quests", sub: "Sponsored ecosystem", cat: "partners" },
  { icon: "groups", color: "text-brand-gold", title: "14. Community", sub: "Polls & moderation", cat: "community" },
  { icon: "video_call", color: "text-dark-primary", title: "15. Content Creation", sub: "Guides & reels", cat: "community" },
  { icon: "person_add", color: "text-brand-lime", title: "16. Verified Referrals", sub: "Anti-fraud gated", href: "/app/referrals" },
  { icon: "confirmation_number", color: "text-brand-gold", title: "17. Redeem Codes", sub: "Event & partner codes", href: "/app/ledger" },
  { icon: "ads_click", color: "text-brand-gold", title: "18. Tap & Earn", sub: "Tap coin · energy · daily cap", href: "/app/play/tap" },
  { icon: "sports_esports", color: "text-dark-primary", title: "19. Gaming Rewards", sub: "15 skill-based games", href: "/app/play" },
  { icon: "bolt", color: "text-brand-lime", title: "20. Skill Challenges", sub: "No wagering", cat: "seasonal" },
  { icon: "celebration", color: "text-brand-gold", title: "21. Seasonal Events", sub: "Season 1 sprints", cat: "seasonal" },
  { icon: "star", color: "text-brand-cyan", title: "22. Special Campaigns", sub: "Limited-time drops", cat: "seasonal" },
  { icon: "military_tech", color: "text-brand-lime", title: "23. Achievements", sub: "Ranks & badges", href: "/app/ledger" },
];

export default function Earn() {
  const api = useApi<any>("/api/tasks");
  const ledger = useApi<any>("/api/ledger?limit=10");
  const ads = useApi<any>("/api/ads/status");
  const [lang, setLang] = useState("en");
  const [view, setView] = useState<"opportunities" | "categories" | "history">("opportunities");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recommended");
  const [cat, setCat] = useState("all");
  const [toast, setToast] = useState("");
  const [claiming, setClaiming] = useState(false);
  const t = I18N[lang] ?? I18N.en;

  useEffect(() => { setLang(localStorage.getItem("aime_lang") || "en"); }, []);
  const toggleLang = () => {
    const next = lang === "en" ? "hi" : "en";
    setLang(next); localStorage.setItem("aime_lang", next);
  };

  const tasks: any[] = api.data?.tasks ?? [];
  const completions: any[] = api.data?.completions ?? [];
  const submissions: any[] = api.data?.submissions ?? [];
  const todayKey = new Date().toISOString().slice(0, 10);
  const weekKey = (() => { const n = new Date(); return `${n.getUTCFullYear()}-W${String(Math.ceil(((n.getTime() - Date.UTC(n.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)).padStart(2, "0")}`; })();
  const periodKeyFor = (task: any) =>
    task.period === "daily" ? todayKey : task.period === "weekly" ? weekKey : task.period === "seasonal" ? "season" : "once";
  const isDone = (task: any) => completions.some((c) => c.task_id === task.id && c.period_key === periodKeyFor(task));
  const pendingSub = (task: any) => submissions.find((s) => s.task_id === task.id && s.status === "pending");

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: tasks.length };
    for (const task of tasks) { const c = designerCategory(task); m[c] = (m[c] ?? 0) + 1; }
    return m;
  }, [tasks]);

  const visible = useMemo(() => {
    let list = tasks.filter((task) =>
      (cat === "all" || designerCategory(task) === cat) &&
      (!q || `${task.title} ${task.description ?? ""} ${task.category_slug} ${task.sponsor ?? ""}`.toLowerCase().includes(q.toLowerCase())));
    if (sort === "reward") list = [...list].sort((a, b) => b.points - a.points);
    if (sort === "fast") list = [...list].sort((a, b) => (a.estimated_minutes ?? 999) - (b.estimated_minutes ?? 999));
    return list;
  }, [tasks, cat, q, sort]);

  if (api.loading) return <DesignerState title="Earn Hub" message="Loading earning opportunities…" backHref="/app" backLabel="Back to Home" />;
  if (api.error) return <DesignerState title="Earn Hub" message={api.error} backHref="/app" backLabel="Back to Home" />;

  const balance = Number(api.data.user?.points_balance ?? 0);
  const checkins: any[] = api.data.checkins ?? [];
  const yesterdayKey = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const latest = checkins[0];
  const streak = latest && (latest.checkin_date === todayKey || latest.checkin_date === yesterdayKey) ? latest.streak_day : 0;
  const claimedToday = latest?.checkin_date === todayKey;
  const rewards = api.data.checkinRewards ?? { base_points: 10, streak_bonus_per_day: 2, max_streak_bonus: 20 };
  const rewardForDay = (day: number) =>
    Number(rewards.base_points ?? 10) + Math.min((day - 1) * Number(rewards.streak_bonus_per_day ?? 2), Number(rewards.max_streak_bonus ?? 20));
  const windowStart = streak >= 9 ? streak - 5 : 1;
  const streakDays = Array.from({ length: 9 }, (_, i) => windowStart + i);
  const nextDay = claimedToday ? streak + 1 : streak + 1;

  const claimCheckin = async () => {
    if (claiming || claimedToday) return;
    setClaiming(true);
    const { json } = await postJson("/api/checkin", {});
    if (json.ok) {
      const pts = json.result?.points_awarded;
      setToast(pts != null ? `+${fmt(pts)} PTS added to your balance.` : "Check-in claimed.");
      window.dispatchEvent(new Event("aime:checkin"));
      api.reload(); ledger.reload();
    } else setToast(json.message ?? "Already checked in today");
    setClaiming(false);
  };

  const jumpToCategory = (c: string) => { setView("opportunities"); setCat(c); };
  const resetFilters = () => { setQ(""); setSort("recommended"); setCat("all"); };

  const recommendedTask = [...tasks].filter((task) => !isDone(task)).sort((a, b) => b.points - a.points)[0];
  const history: any[] = ledger.data?.entries ?? [];
  const providersLive = (ads.data?.providers ?? []).filter((p: any) => p.available).length;
  const providersTotal = (ads.data?.providers ?? []).length;

  const tabBtn = (key: typeof view, label: string) => (
    <button role="tab" aria-selected={view === key} onClick={() => setView(key)}
      className={`py-1.5 px-gutter-sm rounded-full ${view === key ? "bg-dark-surface-container-high text-dark-on-surface" : "text-dark-on-surface-variant"}`}>
      <span className="font-label text-label-md">{label}</span>
    </button>
  );

  return (
    <>
        {/* Page Title & Policy Banner */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-end justify-between gap-gutter-md">
            <div>
              <h1 className="font-headline text-headline-lg">{t.earn_title}</h1>
              <p className="font-body text-body-md text-dark-on-surface-variant">{t.earn_subtitle}</p>
            </div>
            <span className="flex items-center gap-gutter-sm shrink-0">
              <button type="button" onClick={toggleLang} aria-label="Switch language" className="px-gutter-sm py-1 rounded-full bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant">
                <span className="font-label text-label-sm">EN / हिं</span>
              </button>
              <span className="font-label text-label-md text-brand-gold tabular-nums">{t.cat_badge}</span>
            </span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-brand-lime text-[18px]">verified_user</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">{t.policy_note}</span>
            </div>
            <Link href="/app/ledger" className="font-label text-label-sm text-dark-primary tabular-nums shrink-0">{fmt(balance)} PTS</Link>
          </div>
        </section>

        {/* Search & Sort Controls */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="flex-1 relative">
              <span className="material-symbols-outlined text-dark-on-surface-variant text-[18px] absolute left-3 top-1/2 -translate-y-1/2">search</span>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
                placeholder={lang === "hi" ? "कार्य, विज्ञापन, सर्वे खोजें..." : "Search tasks, ads, surveys, partners..."}
                aria-label="Search earning tasks" className="w-full rounded-full bg-dark-surface-container border border-dark-outline-variant pl-9 pr-gutter-md py-2 text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort tasks" className="rounded-full bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-2 text-label-md text-dark-on-surface">
              <option value="recommended">{t.sort_rec}</option>
              <option value="reward">{t.sort_high}</option>
              <option value="fast">{t.sort_fast}</option>
            </select>
          </div>

          {/* Primary View Switcher */}
          <div role="tablist" aria-label="Earn Hub Views" className="grid grid-cols-3 gap-gutter-xs p-1 rounded-full bg-dark-surface-container-low border border-dark-outline-variant">
            {tabBtn("opportunities", t.tab_opp)}
            {tabBtn("categories", t.tab_cat)}
            {tabBtn("history", t.tab_hist)}
          </div>
        </section>

        {/* VIEW 1: OPPORTUNITIES */}
        {view === "opportunities" && (
          <div className="flex flex-col gap-gutter-lg">

            {/* Daily Check-in Streak Grid */}
            <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-title text-title-md">{t.streak_title}</h2>
                  <p className="font-label text-label-md text-dark-on-surface-variant">{t.streak_sub}</p>
                </div>
                <span className="font-label text-label-md text-brand-lime tabular-nums">
                  {claimedToday ? `Day ${streak} Claimed` : `Day ${nextDay} Ready`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {streakDays.map((day) => {
                  const claimed = day <= streak && (claimedToday || day < nextDay) && day <= streak;
                  const isClaimable = !claimedToday && day === nextDay;
                  if (isClaimable) return (
                    <button key={day} type="button" onClick={claimCheckin} disabled={claiming}
                      className="rounded-lg bg-dark-surface-container-high border-2 border-brand-lime p-gutter-sm flex flex-col items-center gap-1">
                      <span className="font-label text-label-sm text-brand-lime">DAY {day}</span>
                      <span className="font-title text-title-md text-brand-gold tabular-nums">{fmt(rewardForDay(day))}</span>
                      <span className="day-status font-label text-label-sm text-dark-on-secondary-container bg-brand-lime px-2 rounded-full">{claiming ? "Claiming…" : "Claim"}</span>
                    </button>
                  );
                  if (claimed && day <= streak) return (
                    <div key={day} className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm flex flex-col items-center gap-1">
                      <span className="font-label text-label-sm text-dark-on-surface-variant">DAY {day}</span>
                      <span className="font-title text-title-md text-brand-gold tabular-nums">{fmt(rewardForDay(day))}</span>
                      <span className="font-label text-label-sm text-success">Claimed</span>
                    </div>
                  );
                  return (
                    <div key={day} className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm flex flex-col items-center gap-1">
                      <span className="font-label text-label-sm text-dark-on-surface-variant">DAY {day}</span>
                      <span className="font-title text-title-md text-dark-on-surface-variant tabular-nums">{fmt(rewardForDay(day))}</span>
                      <span className="font-label text-label-sm text-dark-on-surface-variant">Locked</span>
                    </div>
                  );
                })}
              </div>
              {toast && <p className="font-label text-label-sm text-success">{toast}</p>}
            </section>

            {/* Earn Sub-hub Shortcuts */}
            <section className="grid grid-cols-2 gap-gutter-sm">
              <Link href="/app/earn/ads" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-dark-surface-container-high transition-colors duration-state-change">
                <div className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-brand-lime text-[20px]">smart_display</span>
                  <div>
                    <span className="font-label text-label-lg block">{t.sc_ad}</span>
                    <span className="font-label text-label-sm text-dark-on-surface-variant">
                      {ads.data ? `${providersLive} / ${providersTotal} Providers Live` : "Monetag"}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-dark-on-surface-variant text-[18px]">chevron_right</span>
              </Link>
              <Link href="/app/ledger" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-dark-surface-container-high transition-colors duration-state-change">
                <div className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-brand-gold text-[20px]">confirmation_number</span>
                  <div>
                    <span className="font-label text-label-lg block">{t.sc_redeem}</span>
                    <span className="font-label text-label-sm text-dark-on-surface-variant">Ledger &amp; Ranks</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-dark-on-surface-variant text-[18px]">chevron_right</span>
              </Link>
            </section>

            <AdBanner slot="earn" />

            {/* Recommended Opportunities */}
            <section className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md">{t.rec_title}</h2>
                <Link href="/app/analytics" className="font-label text-label-md text-dark-primary">{t.rec_link}</Link>
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <Link href="/app/earn/ads" className="rounded-xl bg-light-primary text-light-on-primary p-gutter-md flex flex-col justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm">INSTANT · VOLUNTARY</span>
                  <span className="font-title text-title-md">Rewarded Video Batch</span>
                  <span className="font-label text-label-md text-brand-lime tabular-nums">
                    {ads.data?.anyAvailable ? `+${fmt(ads.data.rewardPoints)} PTS / ad` : "Not live yet"}
                  </span>
                </Link>
                {recommendedTask ? (
                  <Link href={`/app/earn/${recommendedTask.id}`} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-brand-cyan">{String(recommendedTask.category_name ?? recommendedTask.category_slug).toUpperCase()}</span>
                    <span className="font-title text-title-md">{recommendedTask.title}</span>
                    <span className="font-label text-label-md text-brand-gold tabular-nums">
                      +{fmt(recommendedTask.points)} PTS{recommendedTask.estimated_minutes ? ` · ${recommendedTask.estimated_minutes}m` : ""}
                    </span>
                  </Link>
                ) : (
                  <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-brand-cyan">PARTNER CAMPAIGN</span>
                    <span className="font-title text-title-md">No campaign available</span>
                    <span className="font-label text-label-md text-brand-gold tabular-nums">Check back soon</span>
                  </div>
                )}
              </div>
            </section>

            {/* Category Filter Chips (Dynamic Counts) */}
            <section className="flex items-center gap-gutter-sm overflow-x-auto pb-1">
              {CHIPS.map(([key, label]) => (
                <button key={key} type="button" onClick={() => setCat(key)} aria-pressed={cat === key}
                  className={`earn-chip shrink-0 px-gutter-lg py-gutter-sm rounded-full ${cat === key
                    ? "bg-dark-primary text-dark-on-primary"
                    : "bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant"}`}>
                  <span className="font-label text-label-md">{label} (<span className="cat-count">{counts[key] ?? 0}</span>)</span>
                </button>
              ))}
            </section>

            {/* Empty Search State */}
            {visible.length === 0 && (
              <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-dark-on-surface-variant text-[28px]">search_off</span>
                <p className="font-title text-title-md">{tasks.length === 0 ? "No tasks available right now" : t.empty_title}</p>
                <p className="font-label text-label-sm text-dark-on-surface-variant">
                  {tasks.length === 0 ? "New earning methods are added by admin without app updates." : t.empty_sub}
                </p>
                <button type="button" onClick={resetFilters} className="px-gutter-lg py-1.5 rounded-full bg-dark-primary text-dark-on-primary">
                  <span className="font-label text-label-md">{t.empty_btn}</span>
                </button>
              </div>
            )}

            {/* Rich Task Cards List (Method-Specific Links) */}
            <section className="flex flex-col gap-gutter-md">
              {visible.map((task) => {
                const c = designerCategory(task);
                const style = CAT_STYLE[c];
                const done = isDone(task);
                const pending = pendingSub(task);
                const milestone = task.config?.milestone;
                const href = c === "ads" ? "/app/earn/ads" : `/app/earn/${task.id}`;
                const actionLabel = done ? "Done" : pending ? "Pending" : style.action;
                const primaryAction = c === "ads" || c === "education" || c === "seasonal";
                return (
                  <article key={task.id} className="task-item rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-md">
                      <div className="flex items-center gap-gutter-md">
                        <div className={`w-10 h-10 rounded-lg ${style.box} flex items-center justify-center shrink-0`}>
                          <span className={`material-symbols-outlined ${style.iconClass} text-[20px]`}>{task.config?.icon ?? style.icon}</span>
                        </div>
                        <div>
                          <h3 className="font-title text-title-md">{task.title}</h3>
                          <p className="font-label text-label-md text-brand-gold tabular-nums">
                            +{fmt(task.points)} PTS · {task.estimated_minutes ? `${task.estimated_minutes}m` : task.period} · {verificationLabel(task)}
                          </p>
                        </div>
                      </div>
                      <Link href={href} className={`px-gutter-lg py-gutter-xs rounded-full shrink-0 ${primaryAction && !done
                        ? "bg-dark-secondary-container text-dark-on-secondary-container"
                        : "bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant"}`}>
                        <span className="font-label text-label-md">{actionLabel}</span>
                      </Link>
                    </div>
                    {milestone && Number(milestone.target) > 0 ? (
                      <>
                        <div className="w-full h-1.5 rounded-full bg-dark-surface-container-low overflow-hidden">
                          <div className="h-full rounded-full bg-brand-lime"
                            style={{ width: `${Math.min(100, (Number(milestone.current ?? 0) / Number(milestone.target)) * 100)}%` }}></div>
                        </div>
                        <div className="flex items-center justify-between text-label-sm text-dark-on-surface-variant">
                          <span>{task.description}</span>
                          <span className="tabular-nums">{milestone.current ?? 0}/{milestone.target}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between text-label-sm text-dark-on-surface-variant">
                        <span>{task.sponsor ? `Sponsored · Provider: ${task.sponsor}` : task.description ?? task.category_name ?? task.category_slug}</span>
                        <span className="tabular-nums">{done ? "Completed" : pending ? "Pending Review" : task.config?.budgetLabel ?? "Available"}</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          </div>
        )}

        {/* VIEW 2: ALL 23 DISTINCT EARNING CATEGORIES */}
        {view === "categories" && (
          <div className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-dark-on-surface-variant">{t.cat_intro}</p>
            <div className="grid grid-cols-2 gap-gutter-sm">
              {CATEGORIES_23.map((c) => {
                const inner = (<>
                  <span className={`material-symbols-outlined ${c.color} text-[20px]`}>{c.icon}</span>
                  <span className="font-title text-title-md">{c.title}</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">{c.sub}</span>
                </>);
                const cls = "rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-1";
                return c.href
                  ? <Link key={c.title} href={c.href} className={cls}>{inner}</Link>
                  : <button key={c.title} type="button" onClick={() => jumpToCategory(c.cat ?? "all")} className={`text-left ${cls}`}>{inner}</button>;
              })}
              <div className="col-span-2 rounded-xl bg-dark-surface-container-low border border-dashed border-dark-outline-variant p-gutter-md flex items-center justify-between gap-2">
                <div>
                  <span className="font-title text-title-md block">23. Future Earning Modules</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Admin-configurable expandable stream</span>
                </div>
                <span className="font-label text-label-sm text-dark-primary">Expandable</span>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: COMPLETION HISTORY */}
        {view === "history" && (
          <div className="flex flex-col gap-gutter-md">
            <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
              {history.length === 0 ? (
                <div className="p-gutter-md flex items-center justify-between">
                  <div>
                    <span className="font-title text-title-md block">No earnings yet</span>
                    <span className="font-label text-label-sm text-dark-on-surface-variant">Complete your first task to see it here.</span>
                  </div>
                  <span className="font-label text-label-lg text-brand-gold tabular-nums">+0 PTS</span>
                </div>
              ) : history.map((e: any) => (
                <div key={e.id} className="p-gutter-md flex items-center justify-between">
                  <div>
                    <span className="font-title text-title-md block">{e.title}</span>
                    <span className={`font-label text-label-sm ${e.status === "verified" ? "text-success" : e.status === "pending" ? "text-warning" : "text-dark-error"}`}>
                      {e.status === "verified" ? "Verified" : e.status === "pending" ? "Pending Review" : "Rejected"} · {sourceLabel(e.sourceType)} · {timeAgo(e.createdAt)}
                    </span>
                  </div>
                  <span className={`font-label text-label-lg tabular-nums ${e.status === "pending" ? "text-dark-on-surface" : "text-brand-gold"}`}>
                    {fmtSigned(e.amount)} PTS
                  </span>
                </div>
              ))}
            </div>
            <Link href="/app/ledger" className="w-full py-gutter-md rounded-full bg-dark-surface-container border border-dark-outline-variant text-center">
              <span className="font-label text-label-md text-dark-primary">{t.hist_btn}</span>
            </Link>
          </div>
        )}
    </>
  );
}
