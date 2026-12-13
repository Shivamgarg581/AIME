import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { getPublicData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

/** Existing transparency content, designer public-website system, real numbers. */
export default async function Transparency() {
  const data = await getPublicData();
  const pct = (k: string) => Math.round((data.allocationBps[k] ?? 0) / 100);
  const buckets: [string, string, string][] = [
    ["Community Reward Reserve", "community", "bg-brand-lime"],
    ["Business", "business", "bg-brand-violet"],
    ["Operations", "operations", "bg-brand-gold"],
    ["Security & Future", "security", "bg-brand-cyan"],
  ];
  return (
    <WebsiteShell>
      <section className="max-w-6xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">TRANSPARENT RESERVE</span>
          <h1 className="font-headline text-headline-lg">Revenue transparency</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-dark-on-surface-variant">This page describes the allocation of settled advertising revenue, not the allocation of 1 billion AIME tokens. <Link className="text-brand-lime underline" href="/tokenomics">View approved tokenomics →</Link></p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-7 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Settled Revenue Split</h2>
            <div className="flex flex-col gap-gutter-md">
              {buckets.map(([label, key, bar]) => (
                <div key={key}>
                  <div className="flex justify-between mb-1">
                    <span className="font-label text-label-md">{label}</span>
                    <span className="font-label text-label-md text-brand-lime tabular-nums">{pct(key)}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
                    <div className={`h-full ${bar} rounded-full`} style={{ width: `${pct(key)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Community reserve today:{" "}
              <span className="font-label text-label-lg text-brand-gold tabular-nums">
                ${(data.reserveMinor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
              {data.seasonName ? <> · Current season: {data.seasonName} ({data.seasonStatus})</> : <> · No season has started yet.</>}
            </p>
          </div>
          <div className="lg:col-span-5 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">How it works</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Allocations are recorded when revenue is <b>settled</b>. Pending revenue never counts. Changing percentages never reduces previously committed community reserves.
            </p>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Points are recorded in an append-only ledger. Users cannot edit their own points or financial data.
            </p>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              The AIME token's reported Mainnet mint is published. Token circulation and airdrop distribution are separate milestones; there is no established market price or points-to-token conversion ratio. Any season date change is announced publicly with a reason.
            </p>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Live reserve and distribution reports appear here from real settled revenue only — we do not publish invented numbers, and rewards are funded only by real settled revenue.
            </p>
          </div>
        </div>
      </section>
    </WebsiteShell>
  );
}
