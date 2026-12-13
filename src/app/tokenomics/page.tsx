import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";

export const metadata = {
  title: "AIME Tokenomics — 1 Billion Token Allocation",
  description: "Explore the AIME Token-2022 allocation plan, transparent community distribution and vesting principles.",
};

const supply = 1_000_000_000;
const allocations = [
  { name: "Community & airdrops", pct: 50, tokens: "500,000,000", color: "#B8FF2E", details: "Multi-season allocations subject to transparent eligibility and anti-fraud checks." },
  { name: "Ecosystem treasury", pct: 20, tokens: "200,000,000", color: "#7C5CFF", details: "Reserved for approved ecosystem development and future programs." },
  { name: "Future liquidity", pct: 10, tokens: "100,000,000", color: "#22D3EE", details: "Token-side allocation only; does not create SOL liquidity or a market price." },
  { name: "Development", pct: 10, tokens: "100,000,000", color: "#F5B82E", details: "Development funding with transparent vesting and release reporting." },
  { name: "Founder", pct: 5, tokens: "50,000,000", color: "#FF88A8", details: "Founder allocation subject to a published vesting schedule." },
  { name: "Partnerships", pct: 5, tokens: "50,000,000", color: "#AFA4C9", details: "Future verified campaigns, partners and ecosystem collaborations." },
] as const;
export default function TokenomicsPage() {
  return (
    <WebsiteShell>
      <section className="mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-8 lg:pt-24">
        <p className="aime-kicker">TRANSPARENT BY DESIGN</p>
        <h1 className="aime-section-title mt-4 max-w-3xl !text-[clamp(2.8rem,6vw,5rem)]">One billion tokens.<br /><span className="aime-gradient-text">One clear allocation.</span></h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-dark-on-surface-variant">AIME's approved allocation policy describes intended use of the reported 1,000,000,000-token Mainnet supply. Allocations are not proof that any token transfers, locks or vesting contracts have occurred.</p>
        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <div className="aime-panel flex flex-col items-center justify-center rounded-[30px] p-8 lg:col-span-5">
            <div className="aime-tokenomics-ring relative flex h-64 w-64 items-center justify-center rounded-full" role="img" aria-label="Community 50 percent, treasury 20 percent, liquidity 10 percent, development 10 percent, founder 5 percent, partnerships 5 percent">
              <div className="flex h-[174px] w-[174px] flex-col items-center justify-center rounded-full border border-white/10 bg-[#181620] text-center">
                <span className="text-xs uppercase tracking-widest text-dark-on-surface-variant">Total supply</span>
                <strong className="mt-2 font-headline text-4xl font-bold">1B</strong>
                <span className="mt-1 text-sm text-brand-lime">AIME</span>
              </div>
            </div>
            <p className="mt-6 text-center text-sm text-dark-on-surface-variant">Token allocation plan · not circulating supply</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {allocations.map(a=>(
              <div key={a.name} className="aime-tokenomics-card rounded-2xl p-5">
                <div className="flex items-center justify-between gap-3"><span className="h-3 w-3 shrink-0 rounded-full" style={{background:a.color}} /><strong className="text-2xl">{a.pct}%</strong></div>
                <h2 className="mt-4 font-headline text-lg font-bold">{a.name}</h2>
                <p className="mt-1 text-sm font-semibold" style={{color:a.color}}>{a.tokens} AIME</p>
                <p className="mt-3 text-xs leading-6 text-dark-on-surface-variant">{a.details}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="aime-panel rounded-2xl p-6"><span className="material-symbols-outlined text-brand-lime" aria-hidden="true">calendar_month</span><h3 className="mt-3 text-lg font-bold">Multi-season rewards</h3><p className="mt-2 text-sm leading-6 text-dark-on-surface-variant">Community tokens are planned for staged seasons. Snapshot rules and dates must be published before claims.</p></div>
          <div className="aime-panel rounded-2xl p-6"><span className="material-symbols-outlined text-brand-cyan" aria-hidden="true">lock_clock</span><h3 className="mt-3 text-lg font-bold">Vesting before release</h3><p className="mt-2 text-sm leading-6 text-dark-on-surface-variant">Founder and development tokens are intended to vest. On-chain locks and schedules remain unverified until published.</p></div>
          <div className="aime-panel rounded-2xl p-6"><span className="material-symbols-outlined text-brand-gold" aria-hidden="true">account_balance_wallet</span><h3 className="mt-3 text-lg font-bold">Treasury controls</h3><p className="mt-2 text-sm leading-6 text-dark-on-surface-variant">No treasury transfers, liquidity deposits or new token issuance without explicit owner approval and independent verification.</p></div>
        </div>
        <div className="aime-panel mt-8 rounded-2xl p-6 sm:p-8">
          <h2 className="font-headline text-xl font-bold">Official published mint</h2>
          <code className="aime-address mt-4 block break-all rounded-xl p-4 text-sm">{AIME_MINT_ADDRESS}</code>
          <div className="mt-5 flex flex-wrap gap-3">
            <a className="aime-secondary-button" href={`https://explorer.solana.com/address/${AIME_MINT_ADDRESS}`} target="_blank" rel="noopener noreferrer">Verify in Solana Explorer ↗</a>
            <Link className="aime-secondary-button" href="/transparency">Settled revenue transparency ↗</Link>
          </div>
          <p className="mt-5 text-xs leading-6 text-dark-on-surface-variant">Token allocation and advertising revenue allocation are two different policies. No established AIME market price, liquidity pool or exchange listing is implied by this page. Reported supply should be independently checked on-chain.</p>
        </div>
      </section>
    </WebsiteShell>
  );
}
