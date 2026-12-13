import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { AIME_MINT_ADDRESS, BOT_URL, getPublicData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

const explorer = `https://explorer.solana.com/address/${AIME_MINT_ADDRESS}`;
const programs = [
  { icon: "task_alt", title: "Verified quests", text: "Complete genuine community tasks. Rewards are credited by server-side checks, not screenshots alone.", tint: "violet", href: "/app/earn" },
  { icon: "stadia_controller", title: "Arcade universe", text: "Discover the growing mini-game collection and compete through skill-based challenges.", tint: "cyan", href: "/app/play" },
  { icon: "smart_display", title: "Optional rewarded ads", text: "Watch only when you choose. Points are credited after a verified provider event.", tint: "lime", href: "/app/earn/ads" },
  { icon: "groups", title: "Community missions", text: "Invite genuine members, follow the ecosystem and work towards season achievements.", tint: "gold", href: "/app/leaderboard" },
] as const;

export default async function WebsiteHome() {
  const data = await getPublicData();
  const reserve = (data.reserveMinor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const seasonName = data.seasonName ?? "Genesis season";
  return (
    <WebsiteShell>
      <div className="aime-site-glow">
        <section className="aime-hero relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-12 lg:gap-16 lg:pb-28 lg:pt-24">
          <div className="relative z-10 lg:col-span-7">
            <div className="aime-eyebrow mb-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-lime">
              <span className="aime-live-dot" aria-hidden="true" />
              Solana Mainnet mint published
            </div>
            <h1 className="aime-display mb-6 font-headline text-[clamp(3.2rem,7vw,6.5rem)] font-bold leading-[0.98] tracking-[-0.065em]">
              Your energy. <span className="aime-gradient-text">Your ecosystem.</span>
            </h1>
            <p className="max-w-xl text-base leading-8 text-dark-on-surface-variant sm:text-lg">
              Meet AIME — the Telegram-first community where real participation becomes
              verified points. Take on quests, play arcade games, and get ready for
              transparent future reward seasons.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a className="aime-primary-button inline-flex items-center gap-2" href={BOT_URL} target="_blank" rel="noopener noreferrer">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">rocket_launch</span>
                Open AIME on Telegram
              </a>
              <Link className="aime-secondary-button inline-flex items-center gap-2" href="/tokenomics">
                Explore tokenomics
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">arrow_outward</span>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-3 text-sm text-dark-on-surface-variant">
              <span className="aime-trust-chip"><span className="material-symbols-outlined text-brand-lime text-[17px]" aria-hidden="true">verified_user</span> Verified activity</span>
              <span className="aime-trust-chip"><span className="material-symbols-outlined text-brand-cyan text-[17px]" aria-hidden="true">wallet</span> No deposit to earn points</span>
              <span className="aime-trust-chip"><span className="material-symbols-outlined text-brand-gold text-[17px]" aria-hidden="true">visibility</span> Transparent rules</span>
            </div>
          </div>
          <div className="relative min-h-[350px] lg:col-span-5 lg:min-h-[520px]" aria-label="AIME token artwork">
            <div className="aime-orbit aime-orbit-one" aria-hidden="true" />
            <div className="aime-orbit aime-orbit-two" aria-hidden="true" />
            <div className="aime-coin-ambient" aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME official coin artwork" width="420" height="420"
              className="aime-hero-coin relative z-10 mx-auto aspect-square w-[min(78%,390px)] rounded-[34%] object-cover shadow-2xl" />
            <div className="aime-floating-label absolute bottom-5 left-0 z-20 flex items-center gap-3 rounded-2xl p-3 sm:left-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-lime/15 text-brand-lime">
                <span className="material-symbols-outlined" aria-hidden="true">token</span>
              </span>
              <span><strong className="block text-sm">1 billion AIME</strong><small className="text-dark-on-surface-variant">Reported Mainnet supply</small></span>
            </div>
            <div className="aime-floating-label absolute right-0 top-0 z-20 rounded-2xl px-4 py-3">
              <span className="block text-xs uppercase tracking-widest text-dark-on-surface-variant">Market price</span>
              <strong className="block text-lg text-brand-gold">Not established</strong>
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-7xl px-5 sm:px-8" aria-label="AIME at a glance">
        <div className="aime-stats-grid grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="aime-stat"><span>Token standard</span><strong>Token-2022</strong><small>Solana Mainnet</small></div>
          <div className="aime-stat"><span>Total reported supply</span><strong>1,000,000,000</strong><small>AIME · 9 decimals</small></div>
          <div className="aime-stat"><span>Community season</span><strong className="truncate text-[clamp(1.1rem,2vw,1.5rem)]" title={seasonName}>{seasonName}</strong><small>{data.seasonStatus ?? "Awaiting activation"}</small></div>
          <div className="aime-stat"><span>Settled community reserve</span><strong>${reserve}</strong><small>USD · no estimates included</small></div>
        </div>
      </section>

      <section id="earn" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="aime-section-heading">
          <div><p className="aime-kicker">THE AIME EXPERIENCE</p>
            <h2 className="aime-section-title">Four ways to <span className="aime-gradient-text">get involved.</span></h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-dark-on-surface-variant">Everything starts with verified off-chain points. Points are not cryptocurrency, and future token allocation is not guaranteed.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {programs.map((item, i) => (
            <Link href={item.href} key={item.title} className={`aime-feature-card aime-feature-${item.tint} group`}>
              <span className="aime-feature-number">0{i + 1}</span>
              <span className="aime-feature-icon"><span className="material-symbols-outlined text-[30px]" aria-hidden="true">{item.icon}</span></span>
              <h3 className="mt-8 font-headline text-xl font-bold">{item.title}</h3>
              <p className="mt-3 min-h-[92px] text-sm leading-6 text-dark-on-surface-variant">{item.text}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white">Explore <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1" aria-hidden="true">arrow_forward</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section id="airdrop" className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:pb-28">
        <div className="aime-panel relative overflow-hidden rounded-[32px] p-6 sm:p-10 lg:p-14">
          <div className="aime-panel-glow" aria-hidden="true" />
          <div className="relative z-10 grid items-center gap-9 lg:grid-cols-2">
            <div>
              <p className="aime-kicker">ONE COMMUNITY. ONE ECOSYSTEM.</p>
              <h2 className="aime-section-title mt-4">From points to <span className="text-brand-lime">possibilities.</span></h2>
              <p className="mt-5 max-w-lg text-base leading-8 text-dark-on-surface-variant">Play, contribute and build your season history. Airdrop eligibility, snapshot dates and actual token claims will be announced separately under published rules.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/app/airdrop" className="aime-primary-button">View airdrop dashboard</Link>
                <Link href="/transparency" className="aime-secondary-button">View transparency</Link>
              </div>
            </div>
            <div className="grid gap-3">
              {[{n:"01",t:"Earn points",d:"Verified tasks, gameplay and eligible rewarded ads."},{n:"02",t:"Follow the season",d:"Check progress and eligibility — no guaranteed conversion."},{n:"03",t:"Wait for verified claims",d:"Distribution begins only after security and launch checks."}].map(s=>(
                <div key={s.n} className="aime-step">
                  <span className="font-mono text-lg text-brand-lime">{s.n}</span><div><strong className="block text-base">{s.t}</strong><p className="mt-1 text-sm leading-6 text-dark-on-surface-variant">{s.d}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-7 px-5 pb-24 sm:px-8 lg:grid-cols-12 lg:pb-32">
        <div className="lg:col-span-5">
          <p className="aime-kicker">VERIFY BEFORE YOU TRUST</p>
          <h2 className="aime-section-title mt-4">A real mint.<br /><span className="aime-gradient-text">Clear boundaries.</span></h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-dark-on-surface-variant">The published mint is independently inspectable. Trading, liquidity and market price are not implied by mint creation. Never send funds to strangers promising airdrop eligibility.</p>
        </div>
        <div className="aime-panel rounded-[28px] p-6 sm:p-8 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2 text-brand-cyan"><span className="material-symbols-outlined" aria-hidden="true">shield</span><strong>Published Solana mint</strong></div>
          <code className="aime-address block break-all rounded-2xl p-4 text-sm leading-6">{AIME_MINT_ADDRESS}</code>
          <div className="mt-6 flex flex-wrap gap-3">
            <a className="aime-secondary-button" href={explorer} target="_blank" rel="noopener noreferrer">Verify on Explorer <span aria-hidden="true">↗</span></a>
            <a className="aime-secondary-button" href={`https://solscan.io/token/${AIME_MINT_ADDRESS}`} target="_blank" rel="noopener noreferrer">View Solscan <span aria-hidden="true">↗</span></a>
            <Link className="aime-secondary-button" href="/tokenomics">Full tokenomics <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
        <div className="aime-cta relative overflow-hidden rounded-[32px] px-6 py-12 text-center sm:px-10 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#26350A]">YOUR JOURNEY STARTS HERE</p>
          <h2 className="mx-auto mt-4 max-w-3xl font-headline text-[clamp(2rem,5vw,3.8rem)] font-bold leading-[1.08] tracking-tight text-[#152107]">Join the AIME universe.</h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-[#26350A]">No token purchase is required to explore the community and begin earning eligible points.</p>
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#151821] px-7 py-4 text-sm font-bold text-white transition hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">Launch Telegram Mini App <span aria-hidden="true">↗</span></a>
        </div>
      </section>
    </WebsiteShell>
  );
}
