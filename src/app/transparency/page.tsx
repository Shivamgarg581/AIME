import WebsiteShell from "@/components/WebsiteShell";
import { getPublicData } from "@/lib/public-data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "AIME Transparency — Revenue, Reserve & Season Status",
  description:
    "How AIME allocates real settled revenue, the community reward reserve and season status. $AIME has no liquidity or market price yet, AIME Points are separate from the token, and no earning is guaranteed.",
  path: "/transparency",
});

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
          <h1 className="font-headline text-headline-lg">Transparency</h1>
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
              The $AIME token exists on Solana Mainnet (supply 1,000,000,000, mint HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9), but there is no liquidity, market price or conversion ratio yet, and points are separate from the token. Any season date change is announced publicly with a reason.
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
