import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { getPublicData, BOT_URL } from "@/lib/public-data";
import { HOME_METADATA } from "@/lib/seo";

export const metadata = HOME_METADATA;

export const dynamic = "force-dynamic";

/** Designer: aime_official_public_website.html — layout/classes/copy verbatim.
 *  Deviations only where required: lh3 images -> /designer assets, mock 40%
 *  reserve -> real allocation_bps, links wired to real routes/bot. */
export default async function WebsiteHome() {
  const data = await getPublicData();
  const communityPct = Math.round((data.allocationBps.community ?? 5000) / 100);
  const seasonLabel = data.seasonName ? data.seasonName.toUpperCase() : "SEASON 1 · GENESIS";
  return (
    <WebsiteShell>
      <section className="max-w-6xl mx-auto px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
          <span className="self-start px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant">
            <span className="font-label text-label-md text-brand-lime">BUILT FOR TELEGRAM &amp; SOLANA</span>
          </span>
          <h1 className="font-headline text-display-lg tracking-tight text-balance">
            EARN GENUINE POINTS. SHARE REAL ECOSYSTEM REWARDS.
          </h1>
          <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose">
            AIME turns verified tasks, voluntary rewarded ads, and skill-based arcade games into a sustainable, revenue-funded community reserve. $AIME exists on Solana Mainnet; it has no liquidity or market price yet.
          </p>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <a href={BOT_URL} className="px-gutter-xl py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container inline-flex items-center gap-gutter-sm">
              <span className="font-label text-label-lg">Start Earning on Telegram</span>
            </a>
            <a href="#airdrop" className="px-gutter-xl py-gutter-md rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
              <span className="font-label text-label-lg">Explore Season 1</span>
            </a>
          </div>
        </div>
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-gutter-md">
          <div className="rounded-2xl bg-light-primary p-gutter-lg text-light-on-primary flex items-center gap-gutter-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME Mascot" className="w-24 h-24 rounded-xl object-cover shrink-0" />
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm">{seasonLabel}</span>
              <h2 className="font-headline text-title-lg">No Daily Points Cap</h2>
              <p className="font-body text-body-md">Earn through tasks, ads &amp; 15 arcade games.</p>
            </div>
          </div>
          <div className="rounded-2xl bg-light-surface-container-lowest text-light-on-surface p-gutter-lg flex items-center justify-between gap-gutter-md">
            <div>
              <span className="font-label text-label-sm text-light-primary">TRANSPARENT RESERVE</span>
              <h2 className="font-headline text-title-lg">{communityPct}% Settled Revenue</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">Allocated to community airdrop rewards.</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME Coin" className="w-16 h-16 rounded-full object-cover shrink-0" />
          </div>
        </div>
      </section>

      <section id="earn" className="max-w-6xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg border-t border-dark-outline-variant">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm text-brand-lime">EARNING ECOSYSTEM</span>
            <h2 className="font-headline text-headline-lg">Four Pillars of AIME Points</h2>
          </div>
          <Link href="/app/earn" className="font-label text-label-lg text-dark-primary">Open Earn Hub →</Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md">
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="material-symbols-outlined text-brand-lime text-[26px]">smart_display</span>
            <h3 className="font-title text-title-md">Voluntary Ads</h3>
            <p className="font-body text-body-md text-dark-on-surface-variant">Watch sponsored spotlights that directly fund the reward reserve.</p>
          </div>
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="material-symbols-outlined text-dark-primary text-[26px]">task_alt</span>
            <h3 className="font-title text-title-md">Partner Quests</h3>
            <p className="font-body text-body-md text-dark-on-surface-variant">Verified product tests, surveys, and educational quizzes.</p>
          </div>
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="material-symbols-outlined text-brand-cyan text-[26px]">sports_esports</span>
            <h3 className="font-title text-title-md">15 Arcade Games</h3>
            <p className="font-body text-body-md text-dark-on-surface-variant">Skill-based tournaments with zero wagering or entry fees.</p>
          </div>
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="material-symbols-outlined text-brand-gold text-[26px]">group_add</span>
            <h3 className="font-title text-title-md">Verified Referrals</h3>
            <p className="font-body text-body-md text-dark-on-surface-variant">Invite real community members and earn milestone bonuses.</p>
          </div>
        </div>
      </section>

      <section id="airdrop" className="max-w-6xl mx-auto px-gutter-lg py-gutter-xl border-t border-dark-outline-variant">
        <div id="roadmap" className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            <span className="font-label text-label-sm text-dark-primary">MILESTONE-BASED LAUNCH</span>
            <h2 className="font-headline text-headline-lg">Sustainable Tokenomics on Solana</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              AIME Points are off-chain reward credits—not cryptocurrency, and separate from the $AIME token (1,000,000,000 supply on Solana Mainnet, no liquidity or market price yet). Any airdrop distribution occurs only after revenue, security and legal milestones are verified; no earning is guaranteed.
            </p>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Community reserve today:{" "}
              <span className="font-label text-label-lg text-brand-gold tabular-nums">
                ${(data.reserveMinor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>{" "}
              from settled revenue. Points and rewards are funded only by real settled revenue.{" "}
              <Link href="/transparency" className="text-dark-primary">See transparency →</Link>
            </p>
          </div>
          <div className="lg:col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME Solana Reserve" className="w-full h-48 object-cover rounded-xl border border-dark-outline-variant" />
          </div>
        </div>
      </section>
    </WebsiteShell>
  );
}
