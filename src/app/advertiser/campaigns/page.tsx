import Link from "next/link";
export default function Campaigns() {
  return <main className="mx-auto max-w-3xl px-5 py-10"><Link href="/advertiser" className="text-aime-blue">← Advertiser</Link>
    <h1 className="mt-4 text-3xl font-black">Campaigns</h1>
    <div className="glass mt-6 rounded-2xl p-6 text-white/75">
      <p>Campaign structure is ready in the data model (sponsored tasks with budgets, caps, verification and completion analytics in admin).</p>
      <p className="mt-2">No live campaigns yet — this page will list real campaigns only, never invented performance numbers.</p>
    </div></main>;
}
