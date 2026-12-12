"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
export default function Leaderboard() {
  const api = useApi<any>("/api/leaderboard");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <><h1 className="text-2xl font-black">Leaderboard</h1>
    {api.data.leaders.length === 0 ? <Card><p className="text-white/60">No verified points yet. Real leaders appear here — no fake names.</p></Card> :
    <Card><ol className="space-y-2">{api.data.leaders.map((u: any, i: number) => <li key={u.id} className="flex justify-between"><span>#{i + 1} @{u.username ?? u.first_name ?? "user"}</span><b>{u.points_balance.toLocaleString()} pts</b></li>)}</ol></Card>}</>;
}
