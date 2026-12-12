"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import { Panel, StatusPill, fmtUsd, fmtNum, inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Designer Panel 3 (Airdrop & Reserve) + season CRUD wired to admin API. */
export default function AdminSeasons() {
  const api = useApi<any>("/api/admin/seasons");
  const overview = useApi<any>("/api/admin/overview");
  const [name, setName] = useState("");
  const [status, setStatus] = useState("draft");
  const [budgetUsd, setBudgetUsd] = useState(0);
  const [msg, setMsg] = useState("");
  const [reason, setReason] = useState<Record<string, string>>({});

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const seasons = api.data.seasons ?? [];
  const current = seasons.find((s: any) => s.status === "active") ?? seasons[0];
  const o = overview.data ?? {};

  async function setSeasonStatus(id: string, next: string) {
    const { json } = await sendJson("/api/admin/seasons", "PATCH", { id, status: next });
    setMsg(json.ok ? `Season ${next}.` : json.message ?? "Update failed");
    api.reload();
  }
  async function extendSeason(s: any) {
    const endsAt = prompt("New end date (YYYY-MM-DD)", s.ends_at ? String(s.ends_at).slice(0, 10) : "");
    if (!endsAt) return;
    if (!reason[s.id]?.trim()) { setMsg("A public change reason is required to move season dates."); return; }
    const { json } = await sendJson("/api/admin/seasons", "PATCH", {
      id: s.id, endsAt: new Date(`${endsAt}T23:59:59Z`).toISOString(), changeReason: reason[s.id] });
    setMsg(json.ok ? "Season date updated and announced publicly." : json.message ?? "Update failed");
    api.reload();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}
      <Panel title={current ? `${current.name} Controls` : "Season 1: Genesis Spark Controls"}>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Snapshot stays locked until Milestone 3 (Security Audit) and Milestone 4 (Legal Readiness) are signed off.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Total Verified Points</span>
            <span className="font-headline text-headline-md text-brand-gold tabular-nums">{fmtNum(o.totalVerifiedPoints ?? 0)} PTS</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Qualified Wallets</span>
            <span className="font-headline text-headline-md tabular-nums">{fmtNum(o.qualifiedWallets ?? 0)}</span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <span className="font-label text-label-sm text-dark-on-surface-variant block">Snapshot Status</span>
            <span className="font-headline text-headline-md text-warning">
              {current?.status === "active" ? "Collecting" : current ? current.status : "Pre-Launch"}
            </span>
          </div>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Community reserve: <span className="font-label text-label-lg text-brand-gold tabular-nums">{fmtUsd(o.reserveMinor ?? 0)}</span>
          {" "}from settled revenue only.
        </p>
      </Panel>

      <Panel title="Create Season">
        <div className="grid gap-gutter-md md:grid-cols-3">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Season Name</label>
            <input className={inputCls} placeholder="Season name" value={name}
              onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
              {["draft", "planned", "active"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Reward Budget (USD)</label>
            <input type="number" min={0} className={`${inputCls} tabular-nums`} value={budgetUsd}
              onChange={(e) => setBudgetUsd(Number(e.target.value))} />
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={name.trim().length < 2} onClick={async () => {
            const { json } = await postJson("/api/admin/seasons",
              { name, status, rewardBudgetMinor: Math.round(budgetUsd * 100), currency: "USD" });
            setMsg(json.ok ? "Season created." : json.message ?? "Failed");
            if (json.ok) setName("");
            api.reload();
          }}>Create Season</button>
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Date changes require a public reason and create an announcement — no silent extensions.
        </p>
      </Panel>

      {seasons.length === 0 &&
        <Panel><p className="font-body text-body-md text-dark-on-surface-variant">No seasons yet. Create Season 1 above.</p></Panel>}
      {seasons.map((s: any) => (
        <Panel key={s.id} title={s.name}>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <StatusPill status={s.status} />
            <span className="font-body text-body-md text-dark-on-surface-variant">
              {s.starts_at ? new Date(s.starts_at).toLocaleDateString() : "start TBD"} →{" "}
              {s.ends_at ? new Date(s.ends_at).toLocaleDateString() : "end TBD"} · budget {fmtUsd(s.reward_budget_minor ?? 0)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {s.status !== "active" && <button className={primaryBtnCls} onClick={() => setSeasonStatus(s.id, "active")}>Activate</button>}
            {s.status === "active" && <button className={ghostBtnCls} onClick={() => setSeasonStatus(s.id, "ended")}>End Season</button>}
            {s.status !== "archived" && <button className={ghostBtnCls} onClick={() => setSeasonStatus(s.id, "archived")}>Archive</button>}
            <input className={`${inputCls} max-w-xs`} placeholder="Public reason for date change"
              value={reason[s.id] ?? ""} onChange={(e) => setReason({ ...reason, [s.id]: e.target.value })} />
            <button className={ghostBtnCls} onClick={() => extendSeason(s)}>Change End Date</button>
          </div>
        </Panel>
      ))}
    </div>
  );
}
