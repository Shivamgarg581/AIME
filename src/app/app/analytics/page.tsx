"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useApi } from "@/components/ui";
import { fmt, fmtSigned, DesignerState } from "@/components/earn/designer";

/**
 * Designer Earnings Analytics (aime_earnings_analytics.html) applied
 * exactly, bound to real ledger history (/api/ledger) and the existing
 * reserve estimate (/api/estimate — verified points share of total
 * eligible community points × actual community reserve). Monetary
 * estimate shows honestly as unavailable until the reserve is funded;
 * calculator scenarios derive from the user's real average daily points
 * (conservative 70% / expected / optimistic 130%, matching lib/estimate).
 */
function money(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US",
      { style: "currency", currency }).format(minor / 100);
  } catch { return `${fmt(minor / 100)} ${currency}`; }
}

export default function Analytics() {
  const ledger = useApi<any>("/api/ledger?limit=1");
  const estimate = useApi<any>("/api/estimate");
  const [range, setRange] = useState<"7d" | "30d" | "all">("7d");
  const [days, setDays] = useState(20);

  const chart = useMemo(() => {
    const daily: any[] = ledger.data?.daily ?? [];
    const weekly: any[] = ledger.data?.weekly ?? [];
    let buckets: { label: string; points: number }[] = [];
    if (range === "7d") {
      buckets = daily.slice(-7).map((d) => ({
        label: "SMTWTFS"[new Date(`${d.date}T00:00:00Z`).getUTCDay()], points: d.points,
      }));
    } else {
      const src = range === "30d" ? daily : weekly;
      const size = Math.max(1, Math.ceil(src.length / 7));
      for (let i = 0; i < src.length; i += size) {
        const slice = src.slice(i, i + size);
        buckets.push({
          label: "SMTWTFS"[new Date(`${slice[slice.length - 1].date}T00:00:00Z`).getUTCDay()],
          points: slice.reduce((a, d) => a + d.points, 0),
        });
      }
      while (buckets.length < 7) buckets.unshift({ label: "·", points: 0 });
      buckets = buckets.slice(-7);
    }
    const total = buckets.reduce((a, b) => a + b.points, 0);
    const max = Math.max(1, ...buckets.map((b) => b.points));
    return { buckets, total, max };
  }, [ledger.data, range]);

  if (ledger.loading) return <DesignerState title="Earnings Analytics" message="Loading your earnings…" />;
  if (ledger.error) return <DesignerState title="Earnings Analytics" message={ledger.error} />;
  const d = ledger.data;
  const est = estimate.data?.estimate;
  const currency = estimate.data?.currency ?? "USD";
  const sharePct = est ? (est.shareBps / 100).toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0") : "0.0";

  const avgDaily = Math.max(0, d.stats?.avgDaily30 ?? 0);
  const scenarios = [
    { label: "Conservative", daily: Math.floor(avgDaily * 0.7), box: "border-dark-outline-variant", labelCls: "text-dark-on-surface-variant", valueCls: "" },
    { label: "Expected", daily: avgDaily, box: "border-brand-violet", labelCls: "text-dark-primary", valueCls: "text-brand-lime" },
    { label: "Optimistic", daily: Math.floor(avgDaily * 1.3), box: "border-dark-outline-variant", labelCls: "text-dark-on-surface-variant", valueCls: "text-brand-gold" },
  ];

  const activityRows: [string, number][] = [
    ["Sponsored Tasks & Partners", d.byActivity?.tasks ?? 0],
    ["Rewarded Advertisements", d.byActivity?.ads ?? 0],
    ["AIME Arcade Games", d.byActivity?.games ?? 0],
    ["Verified Referrals", d.byActivity?.referrals ?? 0],
    ...Object.entries(d.byActivity ?? {})
      .filter(([k]) => !["tasks", "ads", "games", "referrals"].includes(k))
      .map(([k, v]): [string, number] => [
        k === "checkin" ? "Daily Check-ins" : k === "redeem" ? "Redeem Codes"
          : k === "achievement" ? "Achievements" : k[0].toUpperCase() + k.slice(1),
        Number(v),
      ]),
  ];

  const rangeBtn = (key: typeof range, label: string) => (
    <button type="button" onClick={() => setRange(key)}
      className={`px-2.5 py-1 rounded-full ${range === key
        ? "bg-dark-primary text-dark-on-primary"
        : "bg-dark-surface-container-high text-dark-on-surface-variant"}`}>
      <span className="font-label text-label-sm">{label}</span>
    </button>
  );

  return (
    <>

      {/* Task Flow Header */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <Link href="/app/earn" aria-label="Back to Earn Hub" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Earnings Analytics</span>
        <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <span className="font-label text-label-sm text-dark-primary">Live Data</span>
        </span>
      </header>


        {/* Verified, Pending & Period Summary */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-dark-on-surface-variant">Verified Points</span>
              <span className="font-headline text-headline-md text-brand-gold tabular-nums">{fmt(d.balance)}</span>
              <span className="font-label text-label-sm text-success">Eligible for Season 1</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-dark-on-surface-variant">Pending Review</span>
              <span className="font-headline text-headline-md tabular-nums">{fmt(d.pending)}</span>
              <span className="font-label text-label-sm text-warning">Verifying tasks</span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-gutter-xs rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-sm text-center">
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Today</span>
              <span className="font-label text-label-md text-brand-lime tabular-nums">{fmtSigned(d.summary.today)}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Weekly</span>
              <span className="font-label text-label-md text-dark-on-surface tabular-nums">{fmtSigned(d.summary.last7Days)}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Monthly</span>
              <span className="font-label text-label-md text-dark-on-surface tabular-nums">{fmtSigned(d.summary.last30Days)}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Lifetime</span>
              <span className="font-label text-label-md text-brand-gold tabular-nums">{fmt(d.lifetimeEarned)}</span>
            </div>
          </div>
        </section>

        {/* Interactive Activity Chart */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md">Points Velocity</h2>
            <div className="flex items-center gap-1">
              {rangeBtn("7d", "7D")}
              {rangeBtn("30d", "30D")}
              {rangeBtn("all", "All")}
            </div>
          </div>

          <span className="font-headline text-headline-md text-brand-lime tabular-nums">{fmtSigned(chart.total)} PTS</span>

          {/* 7-Bar Clean Chart */}
          <div className="h-32 grid grid-cols-7 items-end gap-gutter-sm pt-gutter-sm">
            {chart.buckets.map((b, i) => {
              const last = i === chart.buckets.length - 1;
              return (
                <div key={i} title={`${fmtSigned(b.points)} PTS`} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div className={`w-full rounded-t-md ${last ? "bg-brand-lime" : "bg-brand-violet"}`}
                    style={{ height: `${b.points > 0 ? Math.max(3, (b.points / chart.max) * 100) : 0}%` }}></div>
                  <span className={`font-label text-label-sm ${last ? "text-brand-lime" : "text-dark-on-surface-variant"}`}>{b.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Season 1 Contribution & Community Reserve */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md">Season 1 Contribution &amp; Reserve</h2>
            <span className="font-label text-label-sm text-dark-primary">{est?.available ? "Live Estimate" : "Estimate Unavailable"}</span>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Personal Season Share</span>
              <span className="font-title text-title-md text-brand-lime tabular-nums">{sharePct}%</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Estimated Share</span>
              <span className="font-title text-title-md text-brand-cyan tabular-nums">
                {est?.available ? money(est.expectedMinor, currency) : "Not available"}
              </span>
            </div>
          </div>
          {est?.available ? (
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              Conservative {money(est.conservativeMinor, currency)} · Expected {money(est.expectedMinor, currency)} · Optimistic {money(est.optimisticMinor, currency)} — based on your verified points as a share of all eligible community points applied to the current community reserve.
            </p>
          ) : (
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              {est?.note ?? "Monetary estimate not yet available: the community reserve has not been funded from actual revenue yet. Points have value only from real settled revenue."}
            </p>
          )}
          <p className="font-label text-label-sm text-dark-on-surface-variant">
            Estimated future $AIME allocation is revenue-based and depends on settled revenue reserves and final Season 1 snapshot rules.
          </p>
        </section>

        {/* Earnings by Category */}
        <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md">Earnings by Activity</h2>
          <div className="flex flex-col gap-gutter-sm">
            {activityRows.map(([label, pts]) => (
              <div key={label} className="flex items-center justify-between">
                <span className="font-body text-body-md">{label}</span>
                <span className="font-label text-label-md text-brand-gold tabular-nums">{fmt(pts)} PTS</span>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Points & Scenario Calculator (No invented token prices) */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md">Monthly Points Calculator</h2>
            <span className="font-label text-label-md text-brand-lime tabular-nums">{days} active days</span>
          </div>

          <input type="range" min="5" max="30" value={days} aria-label="Active days"
            onChange={(e) => setDays(Number(e.target.value))} className="w-full accent-brand-lime" />

          <div className="grid grid-cols-3 gap-gutter-sm">
            {scenarios.map((s) => (
              <div key={s.label} className={`rounded-xl bg-dark-surface-container-low border ${s.box} p-gutter-sm text-center`}>
                <span className={`font-label text-label-sm ${s.labelCls} block`}>{s.label}</span>
                <span className={`font-title text-title-md tabular-nums ${s.valueCls}`}>{fmt(s.daily * days)}</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant block">{fmt(s.daily)} / day</span>
              </div>
            ))}
          </div>

          <p className="font-label text-label-sm text-dark-on-surface-variant">
            {avgDaily > 0
              ? `Assumptions: Expected = your real average of ${fmt(avgDaily)} PTS/day over the last 30 days; Conservative = 70% of that; Optimistic = 130%. No monetary value is implied.`
              : "Assumptions: scenarios use your real average daily points from the last 30 days — earn your first points and this calculator will project from your actual pace. No monetary value is implied."}
          </p>
        </section>

        {/* Historical Monthly Reports */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-md">Historical Monthly Reports</h2>
          <div className="divide-y divide-dark-outline-variant">
            {(d.monthly ?? []).length === 0 ? (
              <div className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-label text-label-md block">No monthly history yet</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Reports appear after your first verified points.</span>
                </div>
                <span className="font-label text-label-md text-brand-gold tabular-nums">+0 PTS</span>
              </div>
            ) : d.monthly.map((m: any) => (
              <div key={m.month} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-label text-label-md block">
                    {new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}
                  </span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">{m.activeDays} active days · {m.rankLabel}</span>
                </div>
                <span className="font-label text-label-md text-brand-gold tabular-nums">{fmtSigned(m.points)} PTS</span>
              </div>
            ))}
          </div>
        </section>
    </>
  );
}
