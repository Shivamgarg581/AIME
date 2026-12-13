"use client";
import { useState } from "react";
import Link from "next/link";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import {
  Panel, StatusPill, inputCls, primaryBtnCls, ghostBtnCls,
  sendJson, fmtNum, fmtUsd,
} from "@/components/admin-ui";
import { EXCHANGE_STATUSES } from "@/lib/launch";

/**
 * Owner launch dashboard: real users/revenue/treasury, honest liquidity
 * status (none), exchange application tracker, snapshot draft controls
 * and launch readiness checklist. Nothing here spends SOL or distributes
 * tokens; those need explicit owner approval elsewhere.
 */
export default function AdminLaunch() {
  const api = useApi<any>("/api/admin/launch");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");
  const [statusBySlug, setStatusBySlug] = useState<Record<string, string>>({});

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data;
  const t = d.treasury ?? {};
  const checklist: any[] = d.checklist ?? [];
  const done = checklist.filter((c) => c.done).length;

  async function act(fn: () => Promise<{ json: any }>, doneMsg: string) {
    setBusy(true); setMsg("");
    const { json } = await fn();
    setBusy(false);
    setMsg(json.ok ? doneMsg : json.message ?? "Failed");
    api.reload();
  }

  const kpis: [string, string][] = [
    ["Total users", d.users?.total === null ? "—" : fmtNum(d.users.total)],
    ["Active users", d.users?.active === null ? "—" : fmtNum(d.users.active)],
    ["Active last 24h", d.users?.active24h === null ? "—" : fmtNum(d.users.active24h)],
    ["New users (7d)", d.users?.new7d === null ? "—" : fmtNum(d.users.new7d)],
    ["Verified wallets", d.users?.qualifiedWallets === null ? "—" : fmtNum(d.users.qualifiedWallets)],
    ["Eligible points", fmtNum(d.airdrop?.totalEligiblePoints ?? 0)],
    ["Settled revenue", fmtUsd(d.revenue?.settledMinor ?? 0)],
    ["Pending revenue", fmtUsd(d.revenue?.pendingMinor ?? 0)],
    ["Community reserve", fmtUsd(d.revenue?.reserveMinor ?? 0)],
    ["Open fraud reports", d.fraudOpen === null ? "—" : fmtNum(d.fraudOpen)],
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {d.migrationRequired && (
        <Panel title="Migration required">
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Apply migration 0009 (tap_state, tap_batches, exchange_applications)
            to enable Tap &amp; Earn credits and editing the exchange tracker.
            Figures below are still real; tracker shows honest defaults.
          </p>
        </Panel>
      )}
      {msg && <p className="font-label text-label-md">{msg}</p>}

      <Panel title="Users & Revenue">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-md">
          {kpis.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">{label}</span>
              <span className="font-headline text-title-lg tabular-nums">{value}</span>
            </div>
          ))}
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Monetag first payout target $5.00 — progress{" "}
          {(d.funding?.monetagProgressPct ?? 0).toFixed(1)}% from settled revenue.
          Rewards are funded only from real settled revenue.
        </p>
      </Panel>

      <Panel title="Treasury (Solana Mainnet)">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Owner wallet SOL</span>
            <span className="font-headline text-title-lg tabular-nums">{t.sol === null ? "unavailable" : t.sol}</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Treasury AIME</span>
            <span className="font-headline text-title-lg tabular-nums">{t.aime === null ? "unavailable" : fmtNum(t.aime)}</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Total supply</span>
            <span className="font-headline text-title-lg tabular-nums">{t.totalSupply === null ? "unavailable" : fmtNum(t.totalSupply)}</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Liquidity</span>
            <span className="font-headline text-title-lg text-warning">None</span>
          </div>
        </div>
        <p className="font-mono text-mono-sm break-all text-dark-on-surface-variant">
          Mint: {t.mint}<br />Owner: {t.ownerAddress}<br />Treasury ATA: {t.treasuryAta}
        </p>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {d.liquidity?.detail} {d.funding?.note}
        </p>
        <div className="flex flex-wrap gap-gutter-sm">
          <a className={ghostBtnCls} target="_blank" rel="noreferrer"
            href={`https://explorer.solana.com/address/${t.mint}`}>Solana Explorer</a>
          <a className={ghostBtnCls} target="_blank" rel="noreferrer"
            href={`https://solscan.io/token/${t.mint}`}>Solscan</a>
          <Link className={ghostBtnCls} href="/admin/token">Token dashboard</Link>
        </div>
      </Panel>

      <Panel title={`Launch Readiness (${done}/${checklist.length})`}>
        {checklist.map((c) => (
          <div key={c.key} className="flex items-start gap-gutter-md">
            <span className={`material-symbols-outlined mt-0.5 text-[20px] ${c.done ? "text-success" : "text-warning"}`}
              style={{ fontVariationSettings: "'FILL' 1" }}>
              {c.done ? "check_circle" : "pending"}
            </span>
            <div>
              <h3 className="font-title text-title-md">{c.label}</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">{c.detail}</p>
            </div>
          </div>
        ))}
      </Panel>

      <Panel title="Airdrop & Snapshot Controls">
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Proposed tokenomics (not yet approved):{" "}
          {(d.airdrop?.proposedTokenomics?.allocations ?? [])
            .map((a: any) => `${a.label} ${a.pct}%`).join(" · ")}
        </p>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Seasons: {(d.airdrop?.seasons ?? []).length === 0 ? "none" :
            d.airdrop.seasons.map((s: any) => `${s.name} (${s.status})`).join(", ")}
          {" · "}Snapshots: {(d.airdrop?.snapshots ?? []).length === 0 ? "none taken" :
            d.airdrop.snapshots.map((s: any) => `${s.name} (${s.status}, ${fmtNum(s.total_points)} pts)`).join(", ")}
        </p>
        <div className="flex flex-wrap gap-gutter-sm items-center">
          <input className={`${inputCls} max-w-sm`} placeholder="Draft snapshot name"
            value={snapshotName} onChange={(e) => setSnapshotName(e.target.value)} />
          <button type="button" className={primaryBtnCls} disabled={busy || snapshotName.trim().length < 3}
            onClick={() => act(
              () => sendJson("/api/admin/launch", "POST", { name: snapshotName.trim() }),
              "Draft snapshot created (no allocation or distribution).",
            )}>
            Create draft snapshot
          </button>
          <Link className={ghostBtnCls} href="/admin/seasons">Season controls</Link>
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Draft only: finalizing a snapshot, allocations and claims need published
          rules and explicit owner approval. No date is promised to users.
        </p>
      </Panel>

      <Panel title="Exchange Application Tracker">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="font-label text-label-sm text-dark-on-surface-variant">
                <th className="py-2 pr-3">Platform</th><th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Requirement</th>
                <th className="py-2">Update</th>
              </tr>
            </thead>
            <tbody>
              {(d.exchanges ?? []).map((e: any) => (
                <tr key={e.slug} className="border-t border-dark-outline-variant align-top">
                  <td className="py-2 pr-3 font-title text-title-md">{e.name}</td>
                  <td className="py-2 pr-3 font-body text-body-md">{e.kind}</td>
                  <td className="py-2 pr-3"><StatusPill status={e.status} /></td>
                  <td className="py-2 pr-3 font-body text-body-md text-dark-on-surface-variant">{e.requirement}</td>
                  <td className="py-2">
                    <div className="flex gap-gutter-xs items-center">
                      <select className={inputCls} aria-label={`Status for ${e.name}`}
                        value={statusBySlug[e.slug] ?? e.status}
                        onChange={(ev) => setStatusBySlug((m) => ({ ...m, [e.slug]: ev.target.value }))}>
                        {EXCHANGE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button type="button" className={ghostBtnCls} disabled={busy}
                        onClick={() => act(
                          () => sendJson("/api/admin/launch", "PATCH", {
                            slug: e.slug, status: statusBySlug[e.slug] ?? e.status,
                          }),
                          `${e.name} updated.`,
                        )}>
                        Save
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          No partnership or listing is claimed until verified live. Paid
          applications and liquidity need explicit owner approval.
        </p>
      </Panel>
    </div>
  );
}
