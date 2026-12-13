export default function Roadmap() {
  const phases = ["Phase 1 — Platform, points ledger, tasks, 15 games, admin","Phase 2 — Telegram launch + ad monetization + reserve funding","Phase 3 — Seasons, referrals, advertiser campaigns","Phase 4 — Token created on Solana Mainnet; liquidity only from real revenue","Phase 5 — Snapshot + airdrop when readiness milestones are met","Phase 6 — Post-launch seasons and ecosystem partners"];
  return <><h1 className="text-2xl font-black">Roadmap</h1>{phases.map((p) => <div key={p} className="glass rounded-2xl p-4">{p}</div>)}</>;
}
