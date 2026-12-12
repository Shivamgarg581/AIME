"use client";
import { useState } from "react";
import { Card, Badge, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
export default function AdminTasks() {
  const api = useApi<any>("/api/admin/tasks"); const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", description: "", category: "community", pointsReward: 50, verificationType: "manual", dailyLimitPerUser: 1 });
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <>
    {msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    <Card><h3 className="font-bold">Create task (no code change needed)</h3>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <input className="glass rounded-xl px-3 py-2" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input className="glass rounded-xl px-3 py-2" placeholder="Description (min 10 chars)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select className="glass rounded-xl px-3 py-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {["social","video","survey","app","community","education","other"].map((c) => <option key={c}>{c}</option>)}</select>
        <input type="number" className="glass rounded-xl px-3 py-2" value={form.pointsReward} onChange={(e) => setForm({ ...form, pointsReward: Number(e.target.value) })} />
      </div>
      <button className="grad-btn mt-3 rounded-xl px-4 py-2 font-semibold" onClick={async () => { const { json } = await postJson("/api/admin/tasks", form); setMsg(json.ok ? "Task created." : JSON.stringify(json)); api.reload(); }}>Create task</button></Card>
    <Card><h3 className="font-bold">Pending submissions ({api.data.pendingSubmissions.length})</h3>
      {api.data.pendingSubmissions.map((s: any) => <div key={s.id} className="mt-2 flex items-center justify-between gap-2 text-sm"><span className="break-all">{JSON.stringify(s.proof)}</span>
        <span className="flex gap-2"><button className="rounded-lg bg-aime-emerald/20 px-3 py-1" onClick={async () => { await fetch("/api/admin/tasks", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "review_submission", submissionId: s.id, approve: true }) }); api.reload(); }}>Approve</button>
        <button className="rounded-lg bg-aime-rose/20 px-3 py-1" onClick={async () => { await fetch("/api/admin/tasks", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "review_submission", submissionId: s.id, approve: false }) }); api.reload(); }}>Reject</button></span></div>)}</Card>
    <div className="grid gap-3 md:grid-cols-2">{api.data.tasks.map((t: any) => <Card key={t.id}><p className="font-bold">{t.title} <Badge>{t.is_active ? "active" : "inactive"}</Badge></p>
      <p className="text-sm text-white/60">{t.description}</p><p className="text-xs text-white/50">{t.points_reward} pts · {t.verification_mode}</p></Card>)}</div>
  </>;
}
