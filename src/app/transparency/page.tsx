import Link from "next/link";
export default function Transparency() {
  return <main className="mx-auto max-w-3xl px-5 py-10"><Link href="/" className="text-aime-blue">← AIME</Link>
    <h1 className="mt-4 text-4xl font-black">Transparency</h1>
    <div className="glass mt-6 space-y-3 rounded-2xl p-6 text-white/80">
      <p><b>Revenue allocation (default, configurable for future revenue):</b> 50% community reward reserve · 25% business · 15% operations · 10% security/future.</p>
      <p>Allocations are recorded when revenue is <b>settled</b>. Pending revenue never counts. Changing percentages never reduces previously committed community reserves.</p>
      <p>Points are recorded in an append-only ledger. Users cannot edit their own points or financial data.</p>
      <p>No mainnet token is deployed. No token price, supply, conversion ratio or launch date is finalized. Any season date change is announced publicly with a reason.</p>
      <p>Live reserve and distribution reports will appear here once real settled revenue exists — we do not publish invented numbers.</p>
    </div></main>;
}
