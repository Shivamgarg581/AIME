"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
export default function AdminUsers() {
  const api = useApi<any>("/api/admin/users");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <Card><h3 className="font-bold">Users ({api.data.users.length})</h3>
    <ul className="mt-2 space-y-1 text-sm">{api.data.users.map((u: any) => <li key={u.id} className="flex justify-between">
      <span>@{u.username ?? u.telegram_id} · {u.status}</span><span>{u.points_balance} pts</span></li>)}</ul>
    <p className="mt-3 text-xs text-white/50">Point adjustments go through the append-only ledger with a reason (API: PATCH /api/admin/users action=adjust_points). Direct balance edits are not possible.</p></Card>;
}
