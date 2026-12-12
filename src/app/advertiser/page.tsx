import Link from "next/link";
export default function Advertiser() {
  return <main className="mx-auto max-w-3xl px-5 py-10"><Link href="/" className="text-aime-blue">← AIME</Link>
    <h1 className="mt-4 text-4xl font-black">Advertiser & partner portal</h1>
    <div className="glass mt-6 space-y-3 rounded-2xl p-6 text-white/80">
      <p>Sponsor verified tasks, quizzes and campaigns to the AIME community. Campaigns are created as admin-managed tasks with budgets, reward caps and verified completion reporting.</p>
      <p>Only provider-permitted incentivized placements are used. No artificial impressions, clicks or installs.</p>
      <Link href="/advertiser/campaigns" className="grad-btn inline-block rounded-xl px-5 py-2.5 font-semibold text-white">Campaigns</Link>
      <p className="text-xs text-white/50">Self-serve advertiser accounts + billing activate in the monetization phase; until then campaigns are onboarded manually by the owner.</p>
    </div></main>;
}
