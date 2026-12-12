"use client";
import { useState } from "react";
import { Card, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
export default function AdminSeasons() {
  const api = useApi<any>("/api/admin/seasons"); const [name, setName] = useState(""); const [msg, setMsg] = useState("");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <>{msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    <Card><h3 className="font-bold">Create season</h3><div className="mt-2 flex gap-2">
      <input className="glass w-full rounded-xl px-3 py-2" placeholder="Season name" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="grad-btn rounded-xl px-4 font-semibold" onClick={async () => { const { json } = await postJson("/api/admin/seasons", { name, status: "draft" }); setMsg(json.ok ? "Season created (draft)." : json.message ?? "Failed"); api.reload(); }}>Create</button></div>
      <p className="mt-2 text-xs text-white/55">Date changes require a public reason and create an announcement — no silent extensions.</p></Card>
    {api.data.seasons.map((s: any) => <Card key={s.id}><p className="font-bold">{s.name} · {s.status}</p>
      <p className="text-sm text-white/60">{s.starts_at ?? "start TBD"} → {s.ends_at ?? "end TBD"} · budget {s.reward_budget_minor} {s.currency} (minor)</p></Card>)}</>;
}
