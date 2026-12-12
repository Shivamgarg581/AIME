"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
import { LEVELS, ACHIEVEMENTS } from "@/lib/levels";
export default function Achievements() {
  const me = useApi<any>("/api/me");
  return <><h1 className="text-2xl font-black">Achievements & levels</h1>
    {me.loading ? <Loading /> : me.error ? <SetupNotice message={me.error} /> :
      <Card><p>Current level: <b>{me.data.level.current.name}</b>{me.data.level.next ? ` · ${me.data.level.pointsToNext} pts to ${me.data.level.next.name}` : " · max level"}</p></Card>}
    <Card><h3 className="font-bold">Levels</h3><ul className="mt-2 space-y-1 text-sm">{LEVELS.map((l: any) => <li key={l.name} className="flex justify-between"><span>{l.name}</span><span className="text-white/50">{l.minPoints.toLocaleString()} pts</span></li>)}</ul></Card>
    <div className="grid grid-cols-2 gap-3">{ACHIEVEMENTS.map((a: any) => <Card key={a.id}><p className="font-bold">{a.name}</p><p className="text-xs text-white/60">{a.description}</p></Card>)}</div></>;
}
