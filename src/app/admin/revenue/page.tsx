"use client";
import { useState } from "react";
import { Card, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
export default function AdminRevenue() {
  const api = useApi<any>("/api/admin/revenue"); const [msg, setMsg] = useState("");
  const [amount, setAmount] = useState(10000); const [source, setSource] = useState("monetag"); const [status, setStatus] = useState("settled");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <>
    {msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    <Card><h3 className="font-bold">Allocation (future settled revenue only)</h3>
      <pre className="mt-2 text-xs">{JSON.stringify(api.data.allocationBps)}</pre>
      <p className="text-xs text-white/55">Default 50% community / 25% business / 15% operations / 10% security. Past reserves are never rewritten.</p></Card>
    <Card><h3 className="font-bold">Record revenue (minor units, e.g. cents)</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <input type="number" className="glass rounded-xl px-3 py-2" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <select className="glass rounded-xl px-3 py-2" value={source} onChange={(e) => setSource(e.target.value)}>{["monetag","adsgram","direct_sponsor","offerwall","sponsorship","affiliate","other"].map((s) => <option key={s}>{s}</option>)}</select>
        <select className="glass rounded-xl px-3 py-2" value={status} onChange={(e) => setStatus(e.target.value)}><option>settled</option><option>pending</option></select>
        <button className="grad-btn rounded-xl px-4 py-2 font-semibold" onClick={async () => { const { json } = await postJson("/api/admin/revenue", { amountMinor: amount, currency: "USD", source, status }); setMsg(json.ok ? "Recorded." : json.message ?? "Failed"); api.reload(); }}>Record</button>
      </div></Card>
    <Card><h3 className="font-bold">Reserves</h3><pre className="mt-2 overflow-auto text-xs">{JSON.stringify(api.data.reserves, null, 2)}</pre></Card>
    <Card><h3 className="font-bold">Transactions</h3><ul className="mt-2 space-y-1 text-sm">{api.data.transactions.map((t: any) =>
      <li key={t.id} className="flex justify-between"><span>{t.source} · {t.status}</span><span>{t.amount_minor} {t.currency}</span></li>)}</ul></Card>
  </>;
}
