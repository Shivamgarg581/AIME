"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
export default function AdminOverview() {
  const api = useApi<any>("/api/admin/overview");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data;
  return <>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{Object.entries(d.counts).map(([k, v]: any) =>
      <Card key={k}><p className="text-2xl font-black">{v}</p><p className="text-xs text-white/55">{k}</p></Card>)}</div>
    <Card><h3 className="font-bold">Integrations</h3><pre className="mt-2 overflow-auto text-xs">{JSON.stringify(d.integrations, null, 2)}</pre></Card>
    <Card><h3 className="font-bold">Exports</h3><div className="mt-2 flex gap-3 text-sm text-aime-blue">
      {["users","ledger","wallets","revenue"].map((t) => <a key={t} href={`/api/admin/export?type=${t}`}>{t}.csv</a>)}</div></Card>
    <Card><h3 className="font-bold">Recent audit log</h3><ul className="mt-2 space-y-1 text-xs text-white/65">
      {d.auditLogs.map((a: any) => <li key={a.id}>{a.created_at} · {a.action} · {a.entity_type}</li>)}</ul></Card>
  </>;
}
