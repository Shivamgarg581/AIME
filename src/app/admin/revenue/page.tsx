"use client";
import { useEffect, useState } from "react";
import { Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import { Panel, StatusPill, EmptyRow, fmtUsd, inputCls, labelCls, primaryBtnCls, sendJson } from "@/components/admin-ui";

/** Revenue restyled to designer admin; allocation editor + record form +
 *  reserves/transactions wired to existing /api/admin/revenue. */
export default function AdminRevenue() {
  const api = useApi<any>("/api/admin/revenue");
  const [msg, setMsg] = useState("");
  const [amountUsd, setAmountUsd] = useState(100);
  const [source, setSource] = useState("monetag");
  const [status, setStatus] = useState("settled");
  const [note, setNote] = useState("");
  const [alloc, setAlloc] = useState<Record<string, number>>({});

  useEffect(() => {
    if (api.data?.allocationBps) setAlloc(api.data.allocationBps);
  }, [api.data]);

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const buckets: [string, string][] = [
    ["Community Reward Reserve", "community"], ["Business", "business"],
    ["Operations", "operations"], ["Security & Future", "security"],
  ];
  const allocSum = buckets.reduce((s, [, k]) => s + (alloc[k] ?? 0), 0);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}

      <Panel title="Allocation (future settled revenue only)">
        <div className="grid gap-gutter-md md:grid-cols-4">
          {buckets.map(([label, key]) => (
            <div key={key} className="flex flex-col gap-gutter-sm">
              <label className={labelCls}>{label} (%)</label>
              <input type="number" min={0} max={100} className={`${inputCls} tabular-nums`}
                value={(alloc[key] ?? 0) / 100}
                onChange={(e) => setAlloc({ ...alloc, [key]: Math.round(Number(e.target.value) * 100) })} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <button className={primaryBtnCls} disabled={allocSum !== 10000} onClick={async () => {
            const { json } = await sendJson("/api/admin/revenue", "PATCH", alloc);
            setMsg(json.ok ? "Allocation updated for future settled revenue only." : json.message ?? "Failed");
            api.reload();
          }}>Save Allocation</button>
          <span className="font-label text-label-md text-dark-on-surface-variant tabular-nums">
            Total {allocSum / 100}%{allocSum !== 10000 ? " — must equal 100%" : ""}
          </span>
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Default 50% community / 25% business / 15% operations / 10% security. Past reserves are never rewritten.
        </p>
      </Panel>

      <Panel title="Record Revenue">
        <div className="grid gap-gutter-md md:grid-cols-4">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Amount (USD)</label>
            <input type="number" min={0} step="0.01" className={`${inputCls} tabular-nums`}
              value={amountUsd} onChange={(e) => setAmountUsd(Number(e.target.value))} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Source</label>
            <select className={inputCls} value={source} onChange={(e) => setSource(e.target.value)}>
              {["monetag", "adsgram", "direct_sponsor", "offerwall", "sponsorship", "affiliate", "other"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>settled</option><option>pending</option>
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Note</label>
            <input className={inputCls} placeholder="Optional note" value={note}
              onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={amountUsd <= 0} onClick={async () => {
            const { json } = await postJson("/api/admin/revenue", {
              amountMinor: Math.round(amountUsd * 100), currency: "USD", source, status,
              note: note || undefined,
            });
            setMsg(json.ok ? (json.note ?? "Recorded.") : json.message ?? "Failed");
            api.reload();
          }}>Record Revenue</button>
        </div>
      </Panel>

      <Panel title="Reserves">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          {(api.data.reserves ?? []).length === 0 &&
            <p className="font-body text-body-md text-dark-on-surface-variant">No reserve yet — it starts with the first settled revenue.</p>}
          {(api.data.reserves ?? []).map((r: any) => (
            <div key={r.currency} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Community Reserve ({r.currency})</span>
              <span className="font-headline text-headline-md text-brand-gold tabular-nums">{fmtUsd(r.balance_minor)}</span>
              <span className="block font-label text-label-sm text-dark-on-surface-variant tabular-nums">
                allocated {fmtUsd(r.total_allocated_minor)} · disbursed {fmtUsd(r.total_disbursed_minor)}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Transactions">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                <th className="py-2 font-label text-label-md">Source</th>
                <th className="py-2 font-label text-label-md">Amount</th>
                <th className="py-2 font-label text-label-md">Status</th>
                <th className="py-2 font-label text-label-md">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {(api.data.transactions ?? []).length === 0 &&
                <EmptyRow colSpan={4} text="No revenue recorded yet." />}
              {(api.data.transactions ?? []).map((t: any) => (
                <tr key={t.id}>
                  <td className="py-3 font-title text-title-md">{t.metadata?.source ?? t.provider_reference ?? "revenue"}</td>
                  <td className="py-3 font-body text-body-md text-brand-lime tabular-nums">
                    {t.currency === "USD" ? fmtUsd(t.amount_minor) : `${t.amount_minor} ${t.currency} (minor)`}
                  </td>
                  <td className="py-3"><StatusPill status={t.status} /></td>
                  <td className="py-3 font-body text-body-md">{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
