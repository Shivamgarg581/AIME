import Link from "next/link";
const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
export default function WebsiteHome() {
  return <main className="mx-auto max-w-5xl px-5 py-10">
    <nav className="flex items-center justify-between"><span className="text-2xl font-black"><span className="grad-text">AIME</span></span>
      <div className="flex gap-4 text-sm text-white/70"><Link href="/earn-info">How to earn</Link><Link href="/transparency">Transparency</Link><Link href="/advertiser">Advertisers</Link><Link href="/app" className="grad-btn rounded-lg px-3 py-1.5 font-semibold text-white">Open Mini App</Link></div></nav>
    <section className="py-16 text-center">
      <p className="text-sm uppercase tracking-widest text-aime-blue">Rewards ecosystem · Points first · Revenue-funded</p>
      <h1 className="mt-3 text-5xl font-black leading-tight">Earn <span className="grad-text">AIME Points</span><br/>from real activity.</h1>
      <p className="mx-auto mt-4 max-w-2xl text-white/70">Tasks, quizzes, skill games, referrals and rewarded ads. A fixed share of actual settled platform revenue funds the community reserve for a future airdrop. Points are not cryptocurrency yet, and earnings are never guaranteed.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/app" className="grad-btn rounded-xl px-6 py-3 font-bold">Launch AIME</Link>
        {BOT ? <a href={`https://t.me/${BOT}`} className="glass rounded-xl px-6 py-3 font-bold">Open in Telegram</a>
             : <span className="glass rounded-xl px-6 py-3 text-white/50">Telegram bot: launching soon</span>}
      </div>
    </section>
    <section className="grid gap-4 md:grid-cols-3">
      {[["Earn","Daily check-in, missions, surveys, quizzes, sponsored tasks and redeem codes — admin can add new methods without code changes."],
        ["Play","15 skill-based games with personal records and server-validated scoring. No wagering."],
        ["Airdrop","Seasons with published eligibility, snapshot and allocation from the real community reserve — 50% of settled net revenue by default."]]
        .map(([t, d]) => <div key={t} className="glass rounded-2xl p-5"><h2 className="text-lg font-bold">{t}</h2><p className="mt-1 text-sm text-white/70">{d}</p></div>)}
    </section>
    <section className="glass mt-8 rounded-2xl p-6">
      <h2 className="text-xl font-bold">Roadmap</h2>
      <ol className="mt-3 space-y-2 text-sm text-white/75">
        <li>1. Platform + points + tasks + games (this build)</li>
        <li>2. Telegram launch, ad monetization, community reserve starts from settled revenue</li>
        <li>3. Seasons, referrals at scale, advertiser campaigns</li>
        <li>4. Token readiness: tokenomics, security + legal review, Solana devnet testing</li>
        <li>5. Airdrop only when published readiness milestones are met — no fake countdown</li>
      </ol>
      <p className="mt-4 text-xs text-white/50">No token is deployed, no token price exists, and no profit is promised. See <Link className="text-aime-blue" href="/transparency">transparency</Link>.</p>
    </section>
    <footer className="flex gap-4 py-10 text-sm text-white/50"><Link href="/app/terms">Terms</Link><Link href="/app/privacy">Privacy</Link><Link href="/app/help">Support</Link></footer>
  </main>;
}
