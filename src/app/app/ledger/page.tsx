"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApi, postJson } from "@/components/ui";
import {
  fmt, fmtSigned, timeAgo, sourceLabel, DesignerState,
} from "@/components/earn/designer";

/**
 * Designer Points Ledger & Ranks (aime_points_ledger_ranks.html) applied
 * exactly, bound to real data from /api/ledger: verified/pending/lifetime
 * balances, period summary, redeem-code form (existing /api/redeem),
 * 11-tier rank progression from real points, achievement badges from real
 * stats, and the searchable/filterable transaction ledger with detail modal.
 */
const STATUS_CHIPS: [string, string][] = [
  ["all", "All"], ["verified", "Verified"], ["pending", "Pending"],
  ["rejected", "Rejected"], ["adjustment", "Adjustments"],
];

export default function Ledger() {
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState("all");
  const [q, setQ] = useState("");
  const [code, setCode] = useState("");
  const [promoMsg, setPromoMsg] = useState<{ text: string; cls: string } | null>(null);
  const [applying, setApplying] = useState(false);
  const [tx, setTx] = useState<any | null>(null);

  const [debouncedQ, setDebouncedQ] = useState("");
  useEffect(() => { const id = setTimeout(() => setDebouncedQ(q), 300); return () => clearTimeout(id); }, [q]);
  const query = useMemo(() => {
    const p = new URLSearchParams({ status, range, limit: "100" });
    if (debouncedQ.trim()) p.set("q", debouncedQ.trim());
    return `/api/ledger?${p.toString()}`;
  }, [status, range, debouncedQ]);
  const api = useApi<any>(query);

  if (api.loading && !api.data) return <DesignerState title="Points Ledger & Ranks" message="Loading your ledger…" backHref="/app/profile" backLabel="Back to Profile" />;
  if (api.error) return <DesignerState title="Points Ledger & Ranks" message={api.error} backHref="/app/profile" backLabel="Back to Profile" />;
  const d = api.data;
  const entries: any[] = d.entries ?? [];
  const rank = d.rank;
  const stats = d.stats ?? {};

  const applyCode = async (value?: string) => {
    const val = (value ?? code).trim().toUpperCase();
    if (value) setCode(value);
    if (!val) { setPromoMsg({ text: "Enter a redeem code before applying.", cls: "text-dark-error" }); return; }
    if (applying) return;
    setApplying(true);
    const { json } = await postJson("/api/redeem", { code: val });
    setApplying(false);
    if (json.ok) {
      setPromoMsg({ text: "Code applied! Points added to your balance.", cls: "text-success" });
      setCode(""); api.reload();
    } else {
      setPromoMsg({ text: json.message ?? "Invalid code. Check spelling or campaign availability.", cls: "text-dark-error" });
    }
  };

  /* Designer badges, unlocked from real stats. */
  const badges = [
    { icon: "verified", color: "text-brand-gold", border: "border-brand-gold", name: "Early Pioneer", unlocked: Boolean(d.user?.createdAt) },
    { icon: "local_fire_department", color: "text-brand-lime", border: "border-brand-lime", name: "7-Day Streak", unlocked: (stats.maxStreak ?? 0) >= 7 },
    { icon: "military_tech", color: "text-dark-primary", border: "border-dark-outline-variant", name: "Season 1 Badge", unlocked: d.balance > 0 },
    { icon: "lock", color: "text-dark-on-surface-variant", border: "border-dark-outline-variant", name: "10 Referrals", unlocked: (stats.referralsVerified ?? 0) >= 10 },
    { icon: "lock", color: "text-dark-on-surface-variant", border: "border-dark-outline-variant", name: "Arcade Master", unlocked: (stats.gamesPlayed ?? 0) >= 50 },
    { icon: "lock", color: "text-dark-on-surface-variant", border: "border-dark-outline-variant", name: "Genesis Hero", unlocked: rank?.current?.tier >= 11 },
  ];
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const entryMeta = (e: any) => {
    if (e.sourceType === "admin" || e.sourceType === "reversal")
      return { label: `Adjustment · ${sourceLabel(e.sourceType)} · ${timeAgo(e.createdAt)}`, cls: "text-brand-cyan", amtCls: "text-brand-lime" };
    if (e.status === "verified")
      return { label: `Verified · ${sourceLabel(e.sourceType)} · ${timeAgo(e.createdAt)}`, cls: "text-success", amtCls: "text-brand-gold" };
    if (e.status === "pending")
      return { label: `Pending Review · ${sourceLabel(e.sourceType)} · ${timeAgo(e.createdAt)}`, cls: "text-warning", amtCls: "text-dark-on-surface" };
    return { label: `Rejected · ${timeAgo(e.createdAt)}`, cls: "text-dark-error", amtCls: "text-dark-on-surface-variant" };
  };

  return (
    <>

      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
        <Link href="/app/profile" aria-label="Back to Profile" className="w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Points Ledger &amp; Ranks</span>
        <span className="w-9 h-9"></span>
      </header>


        {/* Balances & Period Summary */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-md">
            <div>
              <span className="font-label text-label-md text-dark-on-surface-variant">Verified Balance</span>
              <h1 className="font-headline text-display-lg-mobile text-dark-on-surface tabular-nums">{fmt(d.balance)} <span className="text-title-md text-brand-gold">PTS</span></h1>
            </div>
            <span className="px-gutter-sm py-1 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-dark-primary">
              <span className="font-label text-label-sm">Live Ledger</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Pending Review</span>
              <span className="font-title text-title-md text-warning tabular-nums">{fmt(d.pending)} PTS</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Lifetime Earned</span>
              <span className="font-title text-title-md text-brand-gold tabular-nums">{fmt(d.lifetimeEarned)} PTS</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-gutter-xs text-center pt-1 border-t border-dark-outline-variant">
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Today</span>
              <span className="font-label text-label-md text-brand-lime tabular-nums">{fmtSigned(d.summary.today)}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">7 Days</span>
              <span className="font-label text-label-md text-dark-on-surface tabular-nums">{fmtSigned(d.summary.last7Days)}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">30 Days</span>
              <span className="font-label text-label-md text-dark-on-surface tabular-nums">{fmtSigned(d.summary.last30Days)}</span>
            </div>
          </div>
        </section>

        {/* Redeem Code Card */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md">Redeem Event Code</h2>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Event Codes</span>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") applyCode(); }}
              placeholder="Enter code (e.g. SPARK2026)" aria-label="Redeem code"
              className="flex-1 rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface font-mono text-mono-sm" />
            <button type="button" onClick={() => applyCode()} disabled={applying}
              className={`px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container shrink-0 ${applying ? "opacity-40" : ""}`}>
              <span className="font-label text-label-md">{applying ? "Applying…" : "Apply"}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {["SPARK2026", "SEASON0", "WELCOME100", "VIPONLY"].map((c) => (
              <button key={c} type="button" onClick={() => applyCode(c)}
                className="px-2 py-0.5 rounded-md bg-dark-surface-container-low border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant">{c}</button>
            ))}
          </div>
          {promoMsg && <p className={`font-label text-label-sm ${promoMsg.cls}`}>{promoMsg.text}</p>}
        </section>

        {/* 11-Tier Rank Progression */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-md">11-Tier Rank Progression</h2>
              <p className="font-label text-label-sm text-dark-on-surface-variant">Thresholds are configurable · Token rewards come from real settled revenue</p>
            </div>
            <span className="font-label text-label-md text-brand-gold shrink-0">{rank.label}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-dark-surface-container-low overflow-hidden">
            <div className="h-full rounded-full bg-brand-gold" style={{ width: `${rank.progressPct}%` }}></div>
          </div>
          <div className="grid grid-cols-3 gap-gutter-xs text-center">
            {(d.rankTiers ?? []).map((tier: any) => {
              const isCurrent = tier.tier === rank.current.tier;
              const isPassed = tier.tier < rank.current.tier;
              const isLast = tier.tier === 11;
              return (
                <div key={tier.tier} title={`${fmt(tier.minPoints)} PTS`}
                  className={`${isLast ? "col-span-2 " : ""}p-2 rounded-lg border ${isCurrent
                    ? "bg-dark-surface-container-high border-brand-gold"
                    : "bg-dark-surface-container-low border-dark-outline-variant"}`}>
                  <span className={`font-label text-label-sm ${isCurrent ? "text-brand-gold"
                    : isPassed ? "text-success" : isLast ? "text-dark-primary" : "text-dark-on-surface-variant"}`}>
                    {tier.tier}. {tier.name}{isCurrent ? " ★" : ""}
                  </span>
                </div>
              );
            })}
          </div>
          {rank.next && (
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              {fmt(rank.pointsToNext)} PTS to {rank.next.name}
              {d.leaderboardPosition ? ` · Leaderboard #${fmt(d.leaderboardPosition)}` : ""}
            </p>
          )}
        </section>

        {/* Achievements & Seasonal Badges */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md">Achievements &amp; Badges</h2>
            <span className="font-label text-label-sm text-brand-lime tabular-nums">{unlockedCount} / 6 Unlocked</span>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {badges.map((b) => (
              <div key={b.name} className={`rounded-xl bg-dark-surface-container-low border ${b.unlocked ? b.border : "border-dark-outline-variant"} p-gutter-sm flex flex-col items-center text-center gap-1`}>
                <span className={`material-symbols-outlined ${b.unlocked ? b.color : "text-dark-on-surface-variant"} text-[22px]`}
                  style={b.unlocked && b.icon !== "military_tech" ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  {b.unlocked && b.icon === "lock" ? "verified" : b.icon}
                </span>
                <span className={`font-label text-label-sm ${b.unlocked ? "" : "text-dark-on-surface-variant"}`}>{b.name}</span>
                <span className={`font-label text-label-sm ${b.unlocked ? "text-success" : "text-dark-on-surface-variant"}`}>
                  {b.unlocked ? "Unlocked" : "Locked"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Points Transaction Ledger */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg">Points Ledger</h2>
            <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Filter by date"
              className="rounded-full bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-1 text-label-sm text-dark-on-surface">
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>

          <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search reference ID or activity..." aria-label="Search ledger"
            className="w-full rounded-full bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-2 text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant" />

          <div className="flex items-center gap-gutter-xs overflow-x-auto pb-1">
            {STATUS_CHIPS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setStatus(key)} aria-pressed={status === key}
                className={`ledger-chip shrink-0 px-gutter-md py-1 rounded-full text-label-sm ${status === key
                  ? "bg-dark-primary text-dark-on-primary"
                  : "bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant"}`}>{label}</button>
            ))}
          </div>

          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
            {entries.length === 0 ? (
              <div className="p-gutter-md flex flex-col gap-1">
                <span className="font-title text-title-md">No transactions found</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {d.totalEntries === 0 && !q && status === "all" && range === "all"
                    ? "Your verified points movements will appear here."
                    : "Try another search or filter."}
                </span>
              </div>
            ) : entries.map((e: any) => {
              const meta = entryMeta(e);
              return (
                <button key={`${e.id}-${e.status}`} type="button" onClick={() => setTx(e)}
                  className={`ledger-row w-full text-left p-gutter-md flex flex-col ${e.status === "rejected" ? "gap-1.5" : "gap-1"} hover:bg-dark-surface-container-high`}>
                  <div className="flex items-center justify-between w-full">
                    <span className="font-title text-title-md">{e.title}</span>
                    <span className={`font-label text-label-lg tabular-nums ${meta.amtCls}`}>{fmtSigned(e.amount)} PTS</span>
                  </div>
                  <div className="flex items-center justify-between w-full text-label-sm">
                    <span className={meta.cls}>{meta.label}</span>
                    <span className="font-mono text-dark-on-surface-variant">{e.ref}</span>
                  </div>
                  {e.status === "rejected" && (
                    <p className="font-label text-label-sm text-dark-on-surface-variant">Tap for rejection details &amp; dispute option →</p>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Transaction Details Modal */}
        {tx && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center p-gutter-md">
            <div className="w-full max-w-[390px] rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-sm text-dark-primary">{tx.ref}</span>
                <button type="button" onClick={() => setTx(null)} aria-label="Close transaction details"
                  className="w-8 h-8 rounded-full bg-dark-surface-container-high flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
              <div>
                <h3 className="font-title text-title-lg">{tx.title}</h3>
                <p className="font-headline text-headline-md text-brand-gold tabular-nums">{fmtSigned(tx.amount)} PTS</p>
                <p className="font-label text-label-sm text-dark-on-surface-variant">{entryMeta(tx).label}</p>
              </div>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                {tx.note}{tx.balanceAfter != null ? ` Balance after: ${fmt(tx.balanceAfter)} PTS.` : ""}
              </p>
              <Link href="/app/help" className="w-full py-gutter-sm rounded-full bg-dark-primary text-dark-on-primary text-center font-label text-label-md">Open Support / Dispute</Link>
            </div>
          </div>
        )}
    </>
  );
}
