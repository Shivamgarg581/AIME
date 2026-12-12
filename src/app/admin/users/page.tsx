"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, StatusPill, EmptyRow, fmtNum, inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Users restyled to designer admin; search/status/ledger adjustments wired
 *  to the existing PATCH /api/admin/users actions. */
export default function AdminUsers() {
  const [q, setQ] = useState("");
  const [submittedQ, setSubmittedQ] = useState("");
  const api = useApi<any>(`/api/admin/users${submittedQ ? `?q=${encodeURIComponent(submittedQ)}` : ""}`);
  const [msg, setMsg] = useState("");
  const [adjust, setAdjust] = useState<Record<string, { amount: number; reason: string }>>({});

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;

  async function setStatus(userId: string, status: string) {
    const { json } = await sendJson("/api/admin/users", "PATCH",
      { action: "set_status", userId, status });
    setMsg(json.ok ? `User ${status}.` : json.message ?? "Update failed");
    api.reload();
  }
  async function adjustPoints(userId: string) {
    const a = adjust[userId];
    if (!a?.amount || !a.reason?.trim()) { setMsg("Enter an amount and a reason for the adjustment."); return; }
    const { json } = await sendJson("/api/admin/users", "PATCH", {
      action: "adjust_points", userId, amount: a.amount, reason: a.reason,
      idempotencyKey: crypto.randomUUID(),
    });
    setMsg(json.ok ? "Points adjusted through the ledger." : json.message ?? "Adjustment failed");
    api.reload();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}
      <Panel title={`Users (${api.data.users.length})`}>
        <form className="flex flex-wrap gap-gutter-sm" onSubmit={(e) => { e.preventDefault(); setSubmittedQ(q.trim()); }}>
          <input className={`${inputCls} max-w-xs`} placeholder="Search by username" value={q}
            onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className={primaryBtnCls}>Search</button>
          {submittedQ && <button type="button" className={ghostBtnCls}
            onClick={() => { setQ(""); setSubmittedQ(""); }}>Clear</button>}
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                <th className="py-2 font-label text-label-md">User</th>
                <th className="py-2 font-label text-label-md">Points</th>
                <th className="py-2 font-label text-label-md">Status</th>
                <th className="py-2 font-label text-label-md">Adjust Points (ledger)</th>
                <th className="py-2 font-label text-label-md">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {api.data.users.length === 0 &&
                <EmptyRow colSpan={5} text="No users found. Users appear here after their first Telegram sign-in." />}
              {api.data.users.map((u: any) => (
                <tr key={u.id}>
                  <td className="py-3 font-title text-title-md">
                    @{u.username ?? u.telegram_id ?? "user"}
                    <span className="block font-label text-label-sm text-dark-on-surface-variant">
                      {u.first_name ?? ""} · joined {new Date(u.created_at).toLocaleDateString()} · ref {u.referral_code}
                    </span>
                  </td>
                  <td className="py-3 font-label text-label-md text-brand-gold tabular-nums">
                    {fmtNum(u.points_balance)} PTS
                    {u.pending_points > 0 && <span className="block font-label text-label-sm text-warning">+{fmtNum(u.pending_points)} pending</span>}
                  </td>
                  <td className="py-3"><StatusPill status={u.status} /></td>
                  <td className="py-3">
                    <span className="flex flex-wrap items-center gap-gutter-xs">
                      <input type="number" className={`${inputCls} w-24 tabular-nums`} placeholder="± PTS"
                        value={adjust[u.id]?.amount ?? ""}
                        onChange={(e) => setAdjust({ ...adjust, [u.id]: { amount: Number(e.target.value), reason: adjust[u.id]?.reason ?? "" } })} />
                      <input className={`${inputCls} w-36`} placeholder="Reason (required)"
                        value={adjust[u.id]?.reason ?? ""}
                        onChange={(e) => setAdjust({ ...adjust, [u.id]: { amount: adjust[u.id]?.amount ?? 0, reason: e.target.value } })} />
                      <button className={ghostBtnCls} onClick={() => adjustPoints(u.id)}>Apply</button>
                    </span>
                  </td>
                  <td className="py-3">
                    {u.status === "active"
                      ? <button className={ghostBtnCls} onClick={() => setStatus(u.id, "suspended")}>Suspend</button>
                      : <button className={ghostBtnCls} onClick={() => setStatus(u.id, "active")}>Reactivate</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Point adjustments go through the append-only ledger with a reason. Direct balance edits are not possible.
        </p>
      </Panel>
    </div>
  );
}
