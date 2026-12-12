"use client";
import Link from "next/link";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
export default function Profile() {
  const me = useApi<any>("/api/me");
  if (me.loading) return <Loading />;
  if (me.error) return <SetupNotice message={me.error} />;
  const u = me.data.user;
  return <>
    <Card><p className="text-xl font-black">{u.first_name ?? "AIME user"} <span className="text-sm text-white/50">@{u.username ?? u.telegram_id}</span></p>
      <p className="text-sm text-white/65">Level {me.data.level.current.name} · {(u.points_balance ?? 0).toLocaleString()} verified pts · {(u.pending_points ?? 0).toLocaleString()} pending</p>
      <p className="text-sm text-white/65">Referral code: <b>{u.referral_code}</b></p></Card>
    <div className="grid grid-cols-2 gap-3">
      {[["/app/referrals","Referrals"],["/app/achievements","Achievements"],["/app/leaderboard","Leaderboard"],["/app/community","Community"],["/app/notifications","Notifications"],["/app/settings","Settings"],["/app/roadmap","Roadmap"],["/app/help","Help & support"]]
        .map(([href, t]) => <Link key={href} href={href}><Card><p className="font-bold">{t}</p></Card></Link>)}
    </div>
    <Card><h3 className="font-bold">Points history</h3>
      {(me.data.ledger ?? []).length === 0 ? <p className="text-sm text-white/60">Nothing yet.</p> :
      <ul className="mt-2 space-y-1 text-sm">{me.data.ledger.map((l: any) => <li key={l.id} className="flex justify-between"><span>{l.reason} <span className="text-white/40">({l.status})</span></span><span>{l.amount_points > 0 ? "+" : ""}{l.amount_points}</span></li>)}</ul>}
    </Card>
  </>;
}
