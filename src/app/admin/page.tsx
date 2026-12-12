"use client";
import Link from "next/link";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, StatusPill, EmptyRow, fmtUsd, fmtNum } from "@/components/admin-ui";

/** Designer Panel 1 (Overview & Revenue) bound to /api/admin/overview real
 *  aggregates; exports/integrations/audit preserved below in designer style. */
export default function AdminOverview() {
  const api = useApi<any>("/api/admin/overview");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data;
  const bps = d.allocationBps ?? { community: 5000, business: 2500, operations: 1500, security: 1000 };
  const season = (d.seasons ?? []).find((s: any) => s.status === "active") ?? (d.seasons ?? [])[0];
  const kpis: [string, string, string, string][] = [
    ["Settled Ad Revenue", fmtUsd(d.settledMinor), "text-brand-lime",
      `${fmtNum(d.counts.tasks)} tasks · ${fmtNum(d.counts.pendingSubmissions)} pending submissions`],
    ["Pending Settlements", fmtUsd(d.pendingMinor), "", "Not counted until settled"],
    [`Community Reserve (${Math.round((bps.community ?? 0) / 100)}%)`, fmtUsd(d.reserveMinor), "text-brand-gold",
      season ? `Locked for ${season.name}` : "Locked for the first season"],
    ["Verified Active Users", fmtNum(d.counts.activeUsers ?? d.counts.users), "",
      `${fmtNum(d.counts.fraudOpen)} open fraud reports · ${fmtNum(d.counts.referralsPending)} pending referrals`],
  ];
  const split: [string, string, string, string][] = [
    ["Community Reward Reserve", "community", "text-brand-lime", "bg-brand-lime"],
    ["Business", "business", "text-dark-primary", "bg-brand-violet"],
    ["Operations", "operations", "text-brand-gold", "bg-brand-gold"],
    ["Security & Future", "security", "text-brand-cyan", "bg-brand-cyan"],
  ];
  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {kpis.map(([label, value, cls, sub]) => (
          <div key={label} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">{label}</span>
            <span className={`font-headline text-headline-md tabular-nums ${cls}`}>{value}</span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">{sub}</span>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-7 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Revenue by Ad Provider</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                  <th className="py-2 font-label text-label-md">Provider</th>
                  <th className="py-2 font-label text-label-md">Verified Views</th>
                  <th className="py-2 font-label text-label-md">Pending</th>
                  <th className="py-2 font-label text-label-md">Settled</th>
                  <th className="py-2 font-label text-label-md">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-outline-variant">
                {(d.providers ?? []).length === 0 &&
                  <EmptyRow colSpan={5} text="No ad providers configured yet. Seed ad_providers and add provider credentials to start earning." />}
                {(d.providers ?? []).map((p: any) => (
                  <tr key={p.id}>
                    <td className="py-3 font-title text-title-md">{p.name}</td>
                    <td className="py-3 font-body text-body-md tabular-nums">{fmtNum(p.verifiedEvents)}</td>
                    <td className="py-3 font-body text-body-md tabular-nums">{fmtUsd(p.pendingMinor)}</td>
                    <td className="py-3 font-body text-body-md text-brand-lime tabular-nums">{fmtUsd(p.settledMinor)}</td>
                    <td className="py-3"><StatusPill status={p.isActive ? "healthy" : "paused"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Settled Revenue Split</h2>
          <div className="flex flex-col gap-gutter-md">
            {split.map(([label, key, textCls, barCls]) => {
              const pct = Math.round((bps[key] ?? 0) / 100);
              const amount = d.allocationTotals?.[key] ?? Math.round((d.settledMinor ?? 0) * (bps[key] ?? 0) / 10000);
              return (
                <div key={key}>
                  <div className="flex justify-between mb-1">
                    <span className="font-label text-label-md">{label}</span>
                    <span className={`font-label text-label-md tabular-nums ${textCls}`}>{pct}% ({fmtUsd(amount)})</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
                    <div className={`h-full ${barCls} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <Link href="/admin/revenue" className="font-label text-label-lg text-dark-primary">Manage allocation &amp; record revenue →</Link>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <Panel title="Exports" className="lg:col-span-5">
          <div className="flex flex-wrap gap-gutter-md">
            {["users", "ledger", "wallets", "revenue"].map((t) => (
              <a key={t} href={`/api/admin/export?type=${t}`}
                className="font-label text-label-lg text-dark-primary">{t}.csv</a>
            ))}
          </div>
          <h2 className="font-headline text-title-lg">Integrations</h2>
          <div className="flex flex-col gap-gutter-sm">
            {Object.entries(d.integrations ?? {}).map(([k, v]: any) => (
              <div key={k} className="flex items-center justify-between">
                <span className="font-body text-body-md">{k}</span>
                <StatusPill status={v === true ? "connected" : v === false ? "paused" : String(v)} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Recent Audit Log" className="lg:col-span-7">
          <div className="divide-y divide-dark-outline-variant">
            {(d.auditLogs ?? []).length === 0 &&
              <p className="py-3 font-body text-body-md text-dark-on-surface-variant">No admin actions recorded yet.</p>}
            {(d.auditLogs ?? []).map((a: any) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-gutter-md">
                <div>
                  <span className="font-title text-title-md block">{a.action}</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    {a.entity_type} · {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
                <StatusPill status="verified" />
              </div>
            ))}
          </div>
          <Link href="/admin/fraud" className="font-label text-label-lg text-dark-primary">Open Fraud &amp; Audit Logs →</Link>
        </Panel>
      </section>
    </div>
  );
}
