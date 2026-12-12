import Link from "next/link";
export default function EarnInfo() {
  const methods = ["Daily check-in + streaks","Daily/weekly missions","Quizzes & education","Surveys & feedback","Sponsored partner tasks","Rewarded ads (provider-verified)","15 skill games","Referrals (verified friends)","Achievements & seasonal events","Redeem codes","Community contributions"];
  return <main className="mx-auto max-w-3xl px-5 py-10"><Link href="/" className="text-aime-blue">← AIME</Link>
    <h1 className="mt-4 text-4xl font-black">How to earn</h1>
    <p className="mt-2 text-white/70">More verified work = more points. There is no universal daily cap; each activity has its own verification, advertiser and anti-abuse limits.</p>
    <ul className="mt-6 grid gap-3 sm:grid-cols-2">{methods.map((m) => <li key={m} className="glass rounded-xl p-4">{m}</li>)}</ul>
    <p className="mt-6 text-sm text-white/60">Estimated allocation = your verified points ÷ total eligible community points × community reserve. Estimates are not guarantees.</p>
  </main>;
}
