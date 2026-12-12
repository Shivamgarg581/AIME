"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
export default function AdminFraud() {
  const api = useApi<any>("/api/admin/fraud");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <>
    <Card><h3 className="font-bold">Fraud reports ({api.data.fraudReports.length})</h3>
      {api.data.fraudReports.length === 0 ? <p className="text-sm text-white/60">None.</p> :
      <ul className="mt-2 space-y-1 text-sm">{api.data.fraudReports.map((r: any) => <li key={r.id}>{r.status} · {r.category}: {r.description}</li>)}</ul>}</Card>
    <Card><h3 className="font-bold">Referrals ({api.data.referrals.length})</h3>
      <ul className="mt-2 space-y-1 text-sm">{api.data.referrals.map((r: any) => <li key={r.id}>{r.status} · referee {r.referee_id} · {r.rejection_reason ?? ""}</li>)}</ul></Card>
  </>;
}
