"use client";
import { useMemo, useState } from "react";
import { Card, Badge, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import AdReward from "@/components/AdReward";
export default function Earn() {
  const api = useApi<any>("/api/tasks");
  const [q, setQ] = useState(""); const [cat, setCat] = useState("all"); const [sort, setSort] = useState("recommended");
  const [msg, setMsg] = useState(""); const [code, setCode] = useState("");
  const tasks = useMemo(() => {
    let list = api.data?.tasks ?? [];
    if (cat !== "all") list = list.filter((t: any) => (t.category_slug ?? t.type) === cat);
    if (q) list = list.filter((t: any) => `${t.title} ${t.description}`.toLowerCase().includes(q.toLowerCase()));
    if (sort === "points") list = [...list].sort((a: any, b: any) => b.points - a.points);
    if (sort === "fastest") list = [...list].sort((a: any, b: any) => (a.estimated_minutes ?? 99) - (b.estimated_minutes ?? 99));
    return list;
  }, [api.data, q, cat, sort]);
  if (api.loading) return <Loading />;
  if (api.error) return <><SetupNotice message={api.error} /><AdReward /></>;
  const done = new Set((api.data.completions ?? []).map((c: any) => c.task_id));
  return <>
    <h1 className="text-2xl font-black">Earn</h1>
    <AdReward />
    <div className="flex gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" className="glass w-full rounded-xl px-3 py-2" />
      <select value={sort} onChange={(e) => setSort(e.target.value)} className="glass rounded-xl px-2"><option value="recommended">Recommended</option><option value="points">Highest points</option><option value="fastest">Fastest</option></select>
    </div>
    <div className="flex flex-wrap gap-2">{["all", ...(api.data.categories ?? []).map((c: any) => c.slug)].map((c: string) =>
      <button key={c} onClick={() => setCat(c)} className={`rounded-full px-3 py-1 text-xs ${cat === c ? "grad-btn" : "glass"}`}>{c}</button>)}</div>
    {msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    {tasks.length === 0 && <Card><p className="text-white/60">No tasks available right now. New earning methods are added by admin without app updates.</p></Card>}
    {tasks.map((t: any) => <Card key={t.id}>
      <div className="flex items-start justify-between gap-2"><div><p className="font-bold">{t.title}</p><p className="text-sm text-white/65">{t.description}</p></div><Badge>+{t.points} pts</Badge></div>
      <p className="mt-1 text-xs text-white/50">{t.category_slug ?? t.type} · {t.verification} verification · {t.period ?? "once"}{t.estimated_minutes ? ` · ~${t.estimated_minutes} min` : ""}{t.sponsor ? ` · Sponsor: ${t.sponsor}` : ""}</p>
      <button disabled={done.has(t.id)} className="grad-btn mt-3 rounded-xl px-4 py-2 font-semibold disabled:opacity-40"
        onClick={async () => {
          if (t.url) window.open(t.url, "_blank", "noopener");
          const submission = t.verification === "review" ? window.prompt("Paste your submission / proof:") ?? "" : undefined;
          const { json } = await postJson("/api/tasks", { taskId: t.id, submission });
          setMsg(json.ok ? (json.status === "under_verification" ? "Submitted — under verification." : "Task completed, points credited.") : json.message ?? "Could not complete");
          api.reload();
        }}>{done.has(t.id) ? "Completed" : t.verification === "review" ? "Submit for review" : "Complete task"}</button>
    </Card>)}
    <Card><h3 className="font-bold">Redeem code</h3>
      <div className="mt-2 flex gap-2"><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CODE" className="glass w-full rounded-xl px-3 py-2 uppercase" />
      <button className="grad-btn rounded-xl px-4 font-semibold" onClick={async () => { const { json } = await postJson("/api/redeem", { code }); setMsg(json.ok ? "Code redeemed." : json.message ?? "Invalid code"); }}>Redeem</button></div></Card>
  </>;
}
