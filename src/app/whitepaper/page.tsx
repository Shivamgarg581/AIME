import type { Metadata } from "next";
import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { APPROVED_TOKENOMICS, AIME_MINT, AIME_TOTAL_SUPPLY } from "@/lib/tokenomics";
import { BOT_URL, CHANNEL_URL } from "@/lib/public-data";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "AIME Whitepaper — Telegram Rewards & Solana Ecosystem",
  description:
    "Official AIME whitepaper: AIME Points, the $AIME token (1,000,000,000 supply, Token-2022 on Solana Mainnet), 50/20/10/10/5/5 tokenomics, revenue model, roadmap and risks. Points are separate from the token, there is no liquidity or market price yet, and no earning is guaranteed.",
  path: "/whitepaper",
});

/** Public whitepaper / documentation. Honest zero-state wording:
 *  no liquidity, no trading, no guaranteed earnings. */
export default function Whitepaper() {
  const panel =
    "rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md";
  const h2 = "font-headline text-title-lg";
  const body = "font-body text-body-md text-dark-on-surface-variant";
  const toc: [string, string][] = [
    ["overview", "1. Overview"],
    ["points", "2. AIME Points"],
    ["token", "3. The $AIME Token"],
    ["tokenomics", "4. Tokenomics"],
    ["revenue", "5. Revenue Model"],
    ["roadmap", "6. Roadmap"],
    ["risks", "7. Risks & Disclaimer"],
  ];
  return (
    <WebsiteShell>
      <section className="max-w-4xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">OFFICIAL DOCUMENTATION · v1.0 · 13 DEC 2026</span>
          <h1 className="font-headline text-headline-lg">AIME Whitepaper</h1>
          <p className={body}>
            AIME is a Telegram-first rewards ecosystem built in India with a global audience.
            Users earn <b>AIME Points</b> for real activity inside the Mini App; points decide
            each user&apos;s share of rewards funded by real revenue and of the future $AIME
            airdrop seasons. Points are separate from the $AIME token, and no earning is guaranteed.
          </p>
          <nav aria-label="Whitepaper contents" className="flex flex-wrap gap-gutter-md mt-gutter-md">
            {toc.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="font-label text-label-md text-brand-lime underline">{label}</a>
            ))}
          </nav>
        </div>

        <div id="overview" className={panel}>
          <h2 className={h2}>1. Overview</h2>
          <p className={body}>
            AIME combines a Telegram bot (<a className="underline text-brand-lime" href={BOT_URL}>@OfficialAimeBot</a>),
            a Telegram Mini App and this website. The goal is a simple, honest rewards loop:
            genuine user activity creates real advertising and sponsorship revenue, and that
            settled revenue — never printed promises — funds community rewards.
          </p>
          <p className={body}>
            Core principles: no fake users, points, revenue or leaderboard statistics; rewards
            only from real settled revenue, shared pro-rata by verified points; every estimate
            is labelled as an estimate, not a guarantee.
          </p>
        </div>

        <div id="points" className={panel}>
          <h2 className={h2}>2. AIME Points</h2>
          <p className={body}>
            AIME Points are off-chain activity points earned inside the Mini App through daily
            check-in, Tap &amp; Earn, games, tasks, verified rewarded ads and genuine referrals.
            Points have no guaranteed monetary value, no conversion ratio to $AIME, and are not cryptocurrency.
          </p>
          <ul className={`${body} list-disc pl-5 flex flex-col gap-1`}>
            <li>Rewarded ads credit points only after the ad network verifies completion on our server (valued events only), with cooldowns and daily caps.</li>
            <li>Game rewards are proportional to score, with server-side duration checks and daily caps to limit cheating.</li>
            <li>Referral rewards require genuine new users; fake or duplicate accounts are removed.</li>
            <li>Points determine each user&apos;s share of revenue rewards and of each airdrop season, under rules published before every snapshot.</li>
          </ul>
        </div>

        <div id="token" className={panel}>
          <h2 className={h2}>3. The $AIME Token</h2>
          <table className="w-full font-body text-body-md">
            <tbody>
              {[
                ["Name / Symbol", "AIME / $AIME"],
                ["Blockchain", "Solana Mainnet"],
                ["Standard", "Token-2022 (metadata pointer + token metadata)"],
                ["Total supply", `${AIME_TOTAL_SUPPLY.toLocaleString("en-US")} AIME`],
                ["Decimals", "9"],
                ["Liquidity / trading", "None yet — AIME is not tradable and has no market price"],
              ].map(([k, v]) => (
                <tr key={k} className="border-b border-dark-outline-variant">
                  <td className="py-2 pr-4 text-dark-on-surface-variant whitespace-nowrap">{k}</td>
                  <td className="py-2">{v}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2 pr-4 text-dark-on-surface-variant whitespace-nowrap">Mint address</td>
                <td className="py-2 font-mono break-all">
                  {AIME_MINT}{" "}
                  <a className="underline text-brand-lime font-body" href={`https://explorer.solana.com/address/${AIME_MINT}`} target="_blank" rel="noreferrer">Explorer</a>{" · "}
                  <a className="underline text-brand-lime font-body" href={`https://solscan.io/token/${AIME_MINT}`} target="_blank" rel="noreferrer">Solscan</a>
                </td>
              </tr>
            </tbody>
          </table>
          <p className={body}>
            The full supply currently sits in the owner treasury. No allocation transfers,
            liquidity pool or exchange listing has happened. Liquidity, when it comes, will be
            funded from settled revenue and announced publicly first — beware of fake AIME
            tokens and fake listing agents; always verify the mint address above.
          </p>
        </div>

        <div id="tokenomics" className={panel}>
          <h2 className={h2}>4. Tokenomics</h2>
          <div className="flex w-full h-6 rounded-full overflow-hidden">
            {APPROVED_TOKENOMICS.map((a) => (
              <div key={a.key} className={a.color} style={{ width: `${a.pct}%` }} title={`${a.label} ${a.pct}%`} />
            ))}
          </div>
          <table className="w-full font-body text-body-md tabular-nums">
            <tbody>
              {APPROVED_TOKENOMICS.map((a) => (
                <tr key={a.key} className="border-b border-dark-outline-variant">
                  <td className="py-2"><span className={`inline-block w-3 h-3 rounded-full mr-2 ${a.color}`} />{a.label}</td>
                  <td className="py-2 text-right">{a.pct}%</td>
                  <td className="py-2 text-right">{a.tokens.toLocaleString("en-US")}</td>
                  <td className="py-2 pl-4 text-dark-on-surface-variant">{a.vesting}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={body}>
            This is the approved allocation plan (13 Dec 2026), not completed transfers.
            Community tokens release across multiple airdrop seasons, never all at once.
            Full detail: <Link href="/tokenomics" className="underline text-brand-lime">Tokenomics page</Link>.
          </p>
        </div>

        <div id="revenue" className={panel}>
          <h2 className={h2}>5. Revenue Model</h2>
          <ul className={`${body} list-disc pl-5 flex flex-col gap-1`}>
            <li><b>Rewarded advertising</b> inside the Mini App (verified, valued events only).</li>
            <li><b>Sponsored tasks and partnerships</b> from legitimate projects, clearly labelled.</li>
            <li><b>Advertiser portal</b> for campaigns that reach the AIME community.</li>
          </ul>
          <p className={body}>
            Planned allocation of settled revenue: 50% community reserve, 25% business,
            15% operations, 10% security — recorded at settlement and reported on the{" "}
            <Link href="/transparency" className="underline text-brand-lime">Transparency page</Link>.
            If revenue is zero, rewards are zero; AIME does not pay rewards from promises.
          </p>
        </div>

        <div id="roadmap" className={panel}>
          <h2 className={h2}>6. Roadmap</h2>
          <ol className={`${body} list-decimal pl-5 flex flex-col gap-1`}>
            <li><b>Season 1 (Genesis):</b> points campaign, first 1,000 genuine users, real ad revenue, active community.</li>
            <li><b>Growth:</b> more tasks, games and sponsored activities; social channels; partnership outreach.</li>
            <li><b>Revenue-funded liquidity:</b> a DEX pool only when settled revenue funds it and the owner approves publicly.</li>
            <li><b>Airdrop seasons:</b> claim-based distribution by verified points, rules published before each snapshot.</li>
            <li><b>Listings:</b> legitimate discovery platforms and exchanges only after real liquidity and organic volume — no paid fake listings.</li>
          </ol>
          <p className={body}>Dates are announced in <a className="underline text-brand-lime" href={CHANNEL_URL}>official announcements</a> when confirmed; no date in this document is a promise.</p>
        </div>

        <div id="risks" className={panel}>
          <h2 className={h2}>7. Risks &amp; Disclaimer</h2>
          <ul className={`${body} list-disc pl-5 flex flex-col gap-1`}>
            <li>AIME Points are not cryptocurrency, have no guaranteed value, and may never convert to anything of value.</li>
            <li>$AIME currently has no liquidity, no market price and no exchange listing; it may never gain any.</li>
            <li>Rewards depend entirely on real settled revenue, which may be small or zero.</li>
            <li>Cryptocurrency is volatile and risky; never invest money you cannot afford to lose. This document is not financial advice.</li>
            <li>Only trust the official mint address and official channels; scams impersonating AIME are possible.</li>
            <li>Features, rules and allocations may change; material changes will be announced publicly.</li>
          </ul>
        </div>
      </section>
    </WebsiteShell>
  );
}
