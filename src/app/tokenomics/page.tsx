import WebsiteShell from "@/components/WebsiteShell";
import {
  APPROVED_TOKENOMICS, VESTING_PLAN, SEASON_PLAN, AIME_MINT,
  PRICE_TARGET_INR,
} from "@/lib/tokenomics";
import { getLiquidityProgress } from "@/lib/liquidity-server";

export const dynamic = "force-dynamic";

/** Public tokenomics: approved allocation plan, vesting plan, season
 *  plan, liquidity funding tracker. Plan only — no transfers yet. */
export default async function Tokenomics() {
  const liq = await getLiquidityProgress();
  const panel = "rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md";
  return (
    <WebsiteShell>
      <section className="max-w-7xl mx-auto px-5 py-16 sm:px-8 flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">APPROVED ALLOCATION PLAN · 13 DEC 2026</span>
          <h1 className="aime-section-title">AIME Tokenomics</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Total supply 1,000,000,000 AIME · 9 decimals · Token-2022 on Solana Mainnet.
            Mint: <span className="font-mono break-all">{AIME_MINT}</span>{" "}
            <a className="underline text-brand-lime" href={`https://explorer.solana.com/address/${AIME_MINT}`} target="_blank" rel="noreferrer">Explorer</a>{" · "}
            <a className="underline text-brand-lime" href={`https://solscan.io/token/${AIME_MINT}`} target="_blank" rel="noreferrer">Solscan</a>
          </p>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            This is the approved allocation <b>plan</b>. All tokens currently sit in the owner
            treasury; no allocation transfers have happened. Proposed initial price target:
            ₹{PRICE_TARGET_INR} per AIME — a <b>target only, not a market price</b>. No trading
            or liquidity pool exists yet.
          </p>
        </div>

        <div className={panel}>
          <h2 className="font-headline text-title-lg">Allocation</h2>
          <div className="flex w-full h-6 rounded-full overflow-hidden">
            {APPROVED_TOKENOMICS.map((a) => (
              <div key={a.key} className={a.color} style={{ width: `${a.pct}%` }} title={`${a.label} ${a.pct}%`} />
            ))}
          </div>
          <div className="overflow-x-auto"><table className="w-full font-body text-body-md tabular-nums">
            <tbody>
              {APPROVED_TOKENOMICS.map((a) => (
                <tr key={a.key} className="border-b border-dark-outline-variant">
                  <td className="py-2"><span className={`inline-block w-3 h-3 rounded-full mr-2 ${a.color}`} />{a.label}</td>
                  <td className="py-2 text-right">{a.pct}%</td>
                  <td className="py-2 text-right">{a.tokens.toLocaleString("en-US")} AIME</td>
                  <td className="py-2 pl-4 text-dark-on-surface-variant">{a.vesting}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
          <div className={panel}>
            <h2 className="font-headline text-title-lg">Vesting Plan</h2>
            {VESTING_PLAN.map((v) => (
              <div key={v.bucket}>
                <span className="font-label text-label-md">{v.bucket}</span>
                <p className="font-body text-body-md text-dark-on-surface-variant">
                  {v.cliffMonths > 0 ? `${v.cliffMonths}-month cliff, then linear over ${v.linearMonths} months. ` : ""}{v.note}
                </p>
              </div>
            ))}
          </div>
          <div className={panel}>
            <h2 className="font-headline text-title-lg">Community Seasons (500M pool)</h2>
            {SEASON_PLAN.map((s) => (
              <div key={s.season} className="flex justify-between gap-gutter-md">
                <span className="font-body text-body-md">{s.season}<span className="block text-dark-on-surface-variant">{s.note}</span></span>
                <span className="font-label text-label-md tabular-nums whitespace-nowrap">{s.tokens.toLocaleString("en-US")} ({s.sharePct}%)</span>
              </div>
            ))}
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Rewards are shared by verified points from real settled revenue. Season rules are
              published before each snapshot; no snapshot date is promised until announced.
            </p>
          </div>
        </div>

        <div className={panel}>
          <h2 className="font-headline text-title-lg">Liquidity Funding Progress</h2>
          <div className="w-full h-4 rounded-full bg-dark-surface-container-highest overflow-hidden">
            <div className="h-full bg-brand-lime rounded-full" style={{ width: `${liq.pct}%` }} />
          </div>
          <p className="font-body text-body-md tabular-nums">
            {liq.earmarkedSol.toFixed(4)} / {liq.targetSol} SOL earmarked ({liq.pct.toFixed(1)}%)
            {" · "}Settled revenue so far: ${liq.settledRevenueUsd.toFixed(2)}
            {" · "}Treasury wallet: {liq.treasurySol === null ? "unavailable" : `${liq.treasurySol.toFixed(5)} SOL (owner wallet, not earmarked)`}
          </p>
          <p className="font-body text-body-md text-dark-on-surface-variant">{liq.note}</p>
        </div>
      </section>
    </WebsiteShell>
  );
}
