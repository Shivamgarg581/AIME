"use client";
import Link from "next/link";
import { useState } from "react";
import { Card, Badge, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import AdReward from "@/components/AdReward";
export default function Home() {
  const me = useApi<any>("/api/me"); const [msg, setMsg] = useState("");
  if (me.loading) return <Loading />;
  if (me.error) return <><SetupNotice message={me.error} /><AdReward /></>;
  const u = me.data.user;
  return <>
    <Card className="shadow-glow"><p className="text-sm text-white/60">@{u.username ?? u.telegram_id} · {me.data.level.current.name}</p>
      <p className="mt-1 text-4xl font-black">{(u.points_balance ?? 0).toLocaleString()} <span className="text-base text-aime-blue">AIME Points</span></p>
      <p className="text-sm text-white/60">Pending: {(u.pending_points ?? 0).toLocaleString()} · Points are not crypto yet</p>
      <button className="grad-btn mt-3 rounded-xl px-4 py-2 font-semibold" onClick={async () => { const { json } = await postJson("/api/checkin", {}); setMsg(json.ok ? "Check-in claimed." : json.message ?? "Already checked in today"); me.reload(); }}>Daily check-in</button>
      {msg && <p className="mt-2 text-sm text-aime-emerald">{msg}</p>}</Card>
    <div className="grid grid-cols-2 gap-3">
      {[["/app/earn","Earn","Tasks & missions"],["/app/play","Play","15 skill games"],["/app/airdrop","Airdrop","Season & estimate"],["/app/referrals","Invite","Referral link + QR"],["/app/leaderboard","Leaderboard","Verified points"],["/app/achievements","Achievements","Levels & badges"]]
        .map(([href, t, d]) => <Link key={href} href={href}><Card><p className="font-bold">{t}</p><p className="text-xs text-white/60">{d}</p></Card></Link>)}
    </div>
    <AdReward />
    <Card><h3 className="font-bold">Recent activity</h3>
      {(me.data.ledger ?? []).length === 0 ? <p className="text-sm text-white/60">No points yet — complete your first task.</p> :
        <ul className="mt-2 space-y-1 text-sm">{me.data.ledger.slice(0, 8).map((l: any) => <li key={l.id} className="flex justify-between"><span>{l.reason}</span><Badge>{l.amount_points > 0 ? "+" : ""}{l.amount_points}</Badge></li>)}</ul>}
    </Card>
  </>;
}
