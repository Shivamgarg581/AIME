"use client";
import { useState } from "react";
import { Card, Badge, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
export default function Airdrop() {
  const est = useApi<any>("/api/estimate"); const me = useApi<any>("/api/me");
  const [address, setAddress] = useState(""); const [msg, setMsg] = useState("");
  return <>
    <h1 className="text-2xl font-black">Airdrop</h1>
    <Card><p className="font-bold">Genesis season</p>
      <p className="text-sm text-white/65">No launch date is confirmed yet, so there is no fake countdown. Milestones: Telegram launch → ad revenue settled → community reserve funded → tokenomics + legal/security review → snapshot rules published.</p>
      <p className="mt-2 text-sm">Eligibility: verified points, genuine activity, anti-fraud review, verified Solana wallet (devnet preparation).</p></Card>
    {est.loading ? <Loading /> : est.error ? <SetupNotice message={est.error} /> :
      <Card><h3 className="font-bold">Your estimated allocation</h3>
        {est.data.estimate.available ? <>
          <p className="mt-1 text-sm">Share of reserve: {(est.data.estimate.shareBps / 100).toFixed(2)}%</p>
          <p className="text-sm">Conservative / Expected / Optimistic (minor units): {est.data.estimate.conservativeMinor} / {est.data.estimate.expectedMinor} / {est.data.estimate.optimisticMinor}</p>
        </> : <p className="mt-1 text-sm text-white/65">Monetary estimate not yet available — it appears only after real ad revenue is settled into the community reserve.</p>}
        <p className="mt-2 text-xs text-white/50">{est.data.disclaimer}</p></Card>}
    <Card><h3 className="font-bold">Solana wallet (devnet prep)</h3>
      <p className="text-sm text-white/65">Save a public address and prove ownership by signing a message. Never enter a seed phrase or private key. No mainnet token exists yet.</p>
      <div className="mt-2 flex gap-2"><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Solana address" className="glass w-full rounded-xl px-3 py-2" />
      <button className="grad-btn rounded-xl px-4 font-semibold" onClick={async () => { const { json } = await postJson("/api/wallet", { address }); setMsg(json.ok ? `Challenge ready: ${json.challenge}` : json.message ?? "Invalid address"); }}>Save</button></div>
      {msg && <p className="mt-2 break-all text-xs text-aime-emerald">{msg}</p>}
      {me.data?.user && <p className="mt-2 text-xs text-white/50">Verified points: {me.data.user.points_balance} · Pending: {me.data.user.pending_points}</p>}
    </Card>
  </>;
}
