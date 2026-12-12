"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import { Panel, StatusPill, EmptyRow, fmtUsd, fmtNum, inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Designer Panel 2 (Tasks & Sponsors): task table + sponsor campaigns +
 *  pending submission review + create form, all wired to admin APIs. */
export default function AdminTasks() {
  const api = useApi<any>("/api/admin/tasks");
  const campaigns = useApi<any>("/api/admin/campaigns");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", description: "", category: "community", pointsReward: 50, verificationType: "manual", dailyLimitPerUser: 1 });

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const taskTitle = new Map<string, string>((api.data.tasks ?? []).map((t: any) => [t.id, t.title]));

  async function review(submissionId: string, approve: boolean) {
    const { json } = await sendJson("/api/admin/tasks", "PATCH",
      { action: "review_submission", submissionId, approve });
    setMsg(json.ok ? (approve ? "Submission approved, points credited." : "Submission rejected.") : json.message ?? "Review failed");
    api.reload();
  }
  async function setTaskStatus(id: string, status: string) {
    const { json } = await sendJson("/api/admin/tasks", "PATCH", { id, status });
    setMsg(json.ok ? `Task ${status}.` : json.message ?? "Update failed");
    api.reload();
  }
  async function campaignAction(id: string, action: string) {
    const { json } = await sendJson("/api/admin/campaigns", "PATCH", { id, action });
    setMsg(json.ok ? `Campaign ${action} done.` : json.message ?? "Campaign update failed");
    campaigns.reload(); api.reload();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}

      <Panel title="Active Task & Reward Budgets">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                <th className="py-2 font-label text-label-md">Task Title</th>
                <th className="py-2 font-label text-label-md">Category</th>
                <th className="py-2 font-label text-label-md">Reward</th>
                <th className="py-2 font-label text-label-md">Completions</th>
                <th className="py-2 font-label text-label-md">Status</th>
                <th className="py-2 font-label text-label-md">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {(api.data.tasks ?? []).length === 0 &&
                <EmptyRow colSpan={6} text="No tasks yet. Use New Task to publish the first one." />}
              {(api.data.tasks ?? []).map((t: any) => (
                <tr key={t.id}>
                  <td className="py-3 font-title text-title-md">{t.title}
                    {t.config?.sponsor && <span className="block font-label text-label-sm text-dark-on-surface-variant">Sponsor: {t.config.sponsor}</span>}
                  </td>
                  <td className="py-3 font-body text-body-md">{t.category_name}</td>
                  <td className="py-3 font-label text-label-md text-brand-gold tabular-nums">{fmtNum(t.points_reward)} PTS</td>
                  <td className="py-3 font-body text-body-md tabular-nums">
                    {fmtNum(t.completions)}{t.config?.totalCompletionsCap ? ` / ${fmtNum(t.config.totalCompletionsCap)}` : ""}
                  </td>
                  <td className="py-3"><StatusPill status={t.status === "active" ? "live" : t.status} /></td>
                  <td className="py-3">
                    {t.status === "active"
                      ? <button className={ghostBtnCls} onClick={() => setTaskStatus(t.id, "paused")}>Pause</button>
                      : <button className={ghostBtnCls} onClick={() => setTaskStatus(t.id, "active")}>Activate</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Sponsor Campaigns">
        {campaigns.loading ? <p className="font-body text-body-md text-dark-on-surface-variant">Loading campaigns…</p>
          : campaigns.error ? <p className="font-body text-body-md text-dark-on-surface-variant">
              Campaigns unavailable: {campaigns.error} (apply migration 0006 if the table is missing)</p>
          : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                    <th className="py-2 font-label text-label-md">Campaign</th>
                    <th className="py-2 font-label text-label-md">Budget</th>
                    <th className="py-2 font-label text-label-md">Reward</th>
                    <th className="py-2 font-label text-label-md">Verified</th>
                    <th className="py-2 font-label text-label-md">Status</th>
                    <th className="py-2 font-label text-label-md">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-outline-variant">
                  {(campaigns.data.campaigns ?? []).length === 0 &&
                    <EmptyRow colSpan={6} text="No sponsor campaigns submitted yet. Submissions from the Advertiser Portal appear here for review." />}
                  {(campaigns.data.campaigns ?? []).map((c: any) => (
                    <tr key={c.id}>
                      <td className="py-3 font-title text-title-md">{c.name}
                        <span className="block font-label text-label-sm text-dark-on-surface-variant">
                          {c.company_name ?? ""} {c.contact_email}</span>
                      </td>
                      <td className="py-3 font-body text-body-md tabular-nums">{fmtUsd(c.budget_minor)}</td>
                      <td className="py-3 font-label text-label-md text-brand-gold tabular-nums">{fmtNum(c.points_reward)} PTS</td>
                      <td className="py-3 font-body text-body-md tabular-nums">{fmtNum(c.verified_completions)}</td>
                      <td className="py-3"><StatusPill status={c.status} /></td>
                      <td className="py-3">
                        <span className="flex flex-wrap gap-gutter-xs">
                          {c.status === "pending_review" && <>
                            <button className={primaryBtnCls} onClick={() => campaignAction(c.id, "approve")}>Approve &amp; Publish</button>
                            <button className={ghostBtnCls} onClick={() => campaignAction(c.id, "reject")}>Reject</button>
                          </>}
                          {c.status === "active" && <button className={ghostBtnCls} onClick={() => campaignAction(c.id, "pause")}>Pause</button>}
                          {c.status === "paused" && <button className={ghostBtnCls} onClick={() => campaignAction(c.id, "resume")}>Resume</button>}
                          {(c.status === "active" || c.status === "paused") &&
                            <button className={ghostBtnCls} onClick={() => campaignAction(c.id, "complete")}>Complete</button>}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Panel>

      <Panel title={`Pending Submissions (${api.data.pendingSubmissions.length})`}>
        <div className="divide-y divide-dark-outline-variant">
          {api.data.pendingSubmissions.length === 0 &&
            <p className="py-3 font-body text-body-md text-dark-on-surface-variant">No submissions waiting for review.</p>}
          {api.data.pendingSubmissions.map((s: any) => (
            <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="min-w-0">
                <span className="font-title text-title-md block">{taskTitle.get(s.task_id) ?? "Task submission"}</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant break-all">
                  {typeof s.proof === "string" ? s.proof : JSON.stringify(s.proof)} · {new Date(s.created_at).toLocaleString()}
                </span>
              </div>
              <span className="flex gap-gutter-sm">
                <button className={primaryBtnCls} onClick={() => review(s.id, true)}>Approve</button>
                <button className={ghostBtnCls} onClick={() => review(s.id, false)}>Reject</button>
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Create Task (no code change needed)">
        <div className="grid gap-gutter-md md:grid-cols-2">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Task Title</label>
            <input className={inputCls} placeholder="Title" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Description</label>
            <input className={inputCls} placeholder="Description (min 10 chars)" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Category</label>
            <select className={inputCls} value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {["social", "video", "survey", "app", "community", "education", "other"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Reward (PTS)</label>
            <input type="number" className={`${inputCls} tabular-nums`} value={form.pointsReward}
              onChange={(e) => setForm({ ...form, pointsReward: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} onClick={async () => {
            const { json } = await postJson("/api/admin/tasks", form);
            setMsg(json.ok ? "Task created." : json.message ?? "Failed");
            api.reload();
          }}>Create Task</button>
        </div>
      </Panel>
    </div>
  );
}
