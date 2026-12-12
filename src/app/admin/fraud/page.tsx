"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, StatusPill, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Designer Panel 4 (Fraud & Audit Logs) wired to /api/admin/fraud PATCH. */
export default function AdminFraud() {
  const api = useApi<any>("/api/admin/fraud");
  const [msg, setMsg] = useState("");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;

  async function resolve(id: string, status: string) {
    const { json } = await sendJson("/api/admin/fraud", "PATCH",
      { action: "resolve_fraud", id, status, resolution: `Marked ${status} from admin console` });
    setMsg(json.ok ? `Report ${status}.` : json.message ?? "Update failed");
    api.reload();
  }
  async function referral(id: string, status: string) {
    const { json } = await sendJson("/api/admin/fraud", "PATCH",
      { action: "set_referral_status", id, status });
    setMsg(json.ok ? `Referral ${status}.` : json.message ?? "Update failed");
    api.reload();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}
      <Panel title="Anti-Fraud & Audit Queue">
        <div className="divide-y divide-dark-outline-variant">
          {api.data.fraudReports.length === 0 &&
            <p className="py-3 font-body text-body-md text-dark-on-surface-variant">No fraud reports. The queue is clear.</p>}
          {api.data.fraudReports.map((r: any) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="min-w-0">
                <span className="font-title text-title-md block">{r.category} — {r.description}</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {new Date(r.created_at).toLocaleString()}
                  {r.reported_user_id ? ` · reported user ${String(r.reported_user_id).slice(0, 8)}…` : ""}
                </span>
              </div>
              <span className="flex items-center gap-gutter-sm">
                <StatusPill status={r.status} />
                {r.status === "open" && <>
                  <button className={ghostBtnCls} onClick={() => resolve(r.id, "reviewing")}>Reviewing</button>
                  <button className={primaryBtnCls} onClick={() => resolve(r.id, "dismissed")}>Dismiss</button>
                  <button className={ghostBtnCls} onClick={() => resolve(r.id, "confirmed")}>Confirm Fraud</button>
                </>}
                {r.status === "reviewing" && <>
                  <button className={primaryBtnCls} onClick={() => resolve(r.id, "dismissed")}>Dismiss</button>
                  <button className={ghostBtnCls} onClick={() => resolve(r.id, "confirmed")}>Confirm Fraud</button>
                </>}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title={`Referrals (${api.data.referrals.length})`}>
        <div className="divide-y divide-dark-outline-variant">
          {api.data.referrals.length === 0 &&
            <p className="py-3 font-body text-body-md text-dark-on-surface-variant">No referrals yet.</p>}
          {api.data.referrals.map((r: any) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <span className="font-title text-title-md block">Referee {String(r.referee_id).slice(0, 8)}…</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {new Date(r.created_at).toLocaleString()}{r.rejection_reason ? ` · ${r.rejection_reason}` : ""}
                </span>
              </div>
              <span className="flex items-center gap-gutter-sm">
                <StatusPill status={r.status} />
                {r.status === "pending" && <>
                  <button className={primaryBtnCls} onClick={() => referral(r.id, "verified")}>Verify</button>
                  <button className={ghostBtnCls} onClick={() => referral(r.id, "rejected")}>Reject</button>
                </>}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Audit Log">
        <div className="divide-y divide-dark-outline-variant">
          {(api.data.auditLogs ?? []).length === 0 &&
            <p className="py-3 font-body text-body-md text-dark-on-surface-variant">No admin actions recorded yet.</p>}
          {(api.data.auditLogs ?? []).map((a: any) => (
            <div key={a.id} className="py-3 flex items-center justify-between gap-gutter-md">
              <div>
                <span className="font-title text-title-md block">{a.action}</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Audit Log · {a.entity_type} · {new Date(a.created_at).toLocaleString()}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-success/15 text-success font-label text-label-sm">Verified</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
