"use client";
/**
 * Airdrop dashboard — designer layout from aime_airdrop_dashboard.html
 * bound to /api/airdrop: real verified/pending points, eligibility,
 * season, settled community reserve, allocation estimate and wallet
 * state. No launch date, no fake countdown, allocation from real settled revenue.
 */
import Link from "next/link";
import { useApi } from "@/components/ui";
import { DesignerNotice, fmt } from "@/components/designer";

function money(minor: number | null | undefined, currency = "USD") {
  return `${currency} ${((minor ?? 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function Airdrop() {
  const api = useApi<any>("/api/airdrop");
  const d = api.data;
  const reserveMinor = Number(d?.reserve?.balance_minor ?? 0);
  const milestones = [
    { title: "1. Community & Earning Hub", body: "Active worldwide · Points ledger live", state: "done" },
    { title: "2. Revenue & Reward Reserve", body: "Ad & sponsor revenue funding reserve", state: reserveMinor > 0 ? "done" : "pending" },
    { title: "3. Tokenomics & Audit", body: "In progress · Public report before snapshot", state: "pending" },
    { title: "4. Snapshot & Allocation", body: "Scheduled after audit & legal readiness", state: "todo" },
    { title: "5. $AIME Claim & Season 2", body: "On-chain Solana claim portal", state: "todo" },
  ] as const;
  const doneCount = milestones.filter((m) => m.state === "done").length;
  const seasonTitle = d?.season?.name
    ? (d.season.name.toLowerCase().includes("season") ? d.season.name : `Season 1: ${d.season.name}`)
    : "Season 1: Genesis Spark";
  const bps = d?.allocationBps;
  const split = bps
    ? `${(bps.community ?? 5000) / 100}% community reserve / ${(bps.business ?? 2500) / 100}% business / ${(bps.operations ?? 1500) / 100}% operations / ${(bps.security ?? 1000) / 100}% security`
    : "50% community reserve / 25% business / 15% operations / 10% security";

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant overflow-hidden">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/designer/aime-coin.png" alt="Airdrop Season 1 Genesis Spark" className="w-full h-36 object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container via-dark-surface-container/60 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
            <div>
              <span className="font-label text-label-sm text-brand-lime">SOLANA ECOSYSTEM</span>
              <h1 className="font-headline text-headline-md">{seasonTitle}</h1>
            </div>
            <span className={`px-gutter-sm py-0.5 rounded-full ${d?.eligible ? "bg-success/15 text-success" : "bg-warning/15 text-warning"}`}>
              <span className="font-label text-label-sm">{d?.eligible ? "Eligible" : "Not yet eligible"}</span>
            </span>
          </div>
        </div>
        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-dark-on-surface-variant">Verified Points</span>
              <span className="font-headline text-title-lg text-brand-gold tabular-nums">{fmt(d?.points?.verified)} PTS</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-dark-on-surface-variant">Pending Review</span>
              <span className="font-headline text-title-lg text-dark-on-surface tabular-nums">{fmt(d?.points?.pending)} PTS</span>
            </div>
          </div>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Final $AIME allocation depends on verified Season 1 points and settled community reward reserve at launch.
          </p>
          {api.error && <DesignerNotice message={api.error} />}
          {!d?.eligible && d && (
            <p className="font-body text-body-md text-dark-on-surface-variant">
              To become eligible: earn verified points{d.eligibility?.hasVerifiedPoints ? " ✓" : ""} and verify a Solana wallet{d.eligibility?.walletVerified ? " ✓" : ""}. Genuine activity and anti-fraud review also apply. No launch date is confirmed yet, so there is no fake countdown.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg">Eligibility Checker</h2>
        {(d?.eligibilityChecker?.criteria ?? []).map((c: any) => (
          <div key={c.key} className="flex items-start gap-gutter-md">
            <span className={`material-symbols-outlined mt-0.5 text-[20px] ${c.met ? "text-success" : "text-warning"}`}
              style={{ fontVariationSettings: "'FILL' 1" }}>{c.met ? "check_circle" : "pending"}</span>
            <div>
              <h3 className="font-title text-title-md">{c.label}</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">{c.detail}</p>
            </div>
          </div>
        ))}
        {!d && <p className="font-body text-body-md text-dark-on-surface-variant">Sign in with Telegram to check your eligibility.</p>}
        <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-md text-dark-on-surface-variant">Estimated $AIME allocation</span>
          <span className="font-headline text-headline-md text-brand-gold tabular-nums">
            {d?.tokenEstimate?.available ? `${fmt(d.tokenEstimate.estimatedTokens)} AIME` : "Not available yet"}
          </span>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            {d?.tokenEstimate?.note ?? "Estimate uses the approved tokenomics plan (50% community pool), shared by verified points. Not guaranteed."}
          </p>
          {d?.token?.mint && (
            <p className="font-mono text-mono-sm text-dark-on-surface-variant break-all">
              Mint: {d.token.mint} · {d.token.network} · {d.token.standard}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-title-lg">Approved Tokenomics Plan</h2>
          <span className="px-gutter-sm py-0.5 rounded-full bg-warning/15 text-warning">
            <span className="font-label text-label-sm">Approved plan · distribution not started</span>
          </span>
        </div>
        {(d?.proposedTokenomics?.allocations ?? []).map((a: any) => (
          <div key={a.key} className="flex items-center justify-between gap-gutter-md">
            <span className="font-body text-body-md text-dark-on-surface-variant">{a.label}</span>
            <span className="font-label text-label-md tabular-nums">{a.pct}% · {fmt(a.tokens)}</span>
          </div>
        ))}
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          Supply 1,000,000,000 AIME. Allocation, vesting and snapshot rules are
          published before any distribution.
        </p>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-brand-violet text-[20px]">account_balance_wallet</span>
            <h2 className="font-title text-title-md">Solana Wallet</h2>
          </div>
          <span className="font-label text-label-sm text-dark-on-surface-variant">Preview Mode</span>
        </div>
        <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-sm text-dark-on-surface-variant break-all">
            {d?.wallet?.address ?? "Not connected (Phantom / Solflare)"}
          </span>
          {d?.wallet?.ownership_verified && (
            <span className="px-gutter-sm py-0.5 rounded-full bg-success/15 text-success shrink-0">
              <span className="font-label text-label-sm">Ready</span>
            </span>
          )}
        </div>
        <Link href="/app/wallet" className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-dark-primary text-dark-on-primary hover:opacity-90 active:scale-95 transition-transform duration-state-change">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">link</span>
          <span className="font-label text-label-lg">{d?.wallet ? "Manage Wallet & Claim" : "Connect Phantom or Solflare"}</span>
        </Link>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg">Launch Milestones</h2>
          <span className="font-label text-label-md text-brand-lime tabular-nums">{Math.round((doneCount / milestones.length) * 100)}% Complete</span>
        </div>
        <div className="flex flex-col gap-gutter-md">
          {milestones.map((m) => (
            <div key={m.title} className="flex items-start gap-gutter-md">
              {m.state === "done" ? (
                <span className="material-symbols-outlined text-success text-[20px] mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              ) : m.state === "pending" ? (
                <span className="material-symbols-outlined text-brand-lime text-[20px] mt-0.5">pending</span>
              ) : (
                <span className="material-symbols-outlined text-dark-on-surface-variant text-[20px] mt-0.5">radio_button_unchecked</span>
              )}
              <div>
                <h3 className="font-title text-title-md">{m.title}</h3>
                <p className="font-body text-body-md text-dark-on-surface-variant">{m.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-dark-primary">TRANSPARENCY CENTER</span>
            <h3 className="font-title text-title-md">Revenue-Funded Reserve</h3>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              {d ? `Settled community reserve: ${money(reserveMinor, d.reserve?.currency ?? "USD")}` : "Live settled figures unlock with backend sync"}
            </p>
          </div>
          <span className="material-symbols-outlined text-dark-on-surface-variant text-[22px]">verified_user</span>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">Revenue allocation: {split}, recorded at settlement.</p>
        {d && (
          d.estimate?.available ? (
            <div className="flex flex-col gap-1">
              <p className="font-body text-body-md">Your estimated share of reserve: {(d.estimate.shareBps / 100).toFixed(2)}%</p>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Conservative {money(d.estimate.conservativeMinor, d.reserve?.currency)} · Expected {money(d.estimate.expectedMinor, d.reserve?.currency)} · Optimistic {money(d.estimate.optimisticMinor, d.reserve?.currency)}
              </p>
            </div>
          ) : (
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Monetary estimate not yet available — it appears only after real ad revenue is settled into the community reserve.
            </p>
          )
        )}
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          {d?.disclaimer ?? "Estimate only, based on real settled revenue. No token price exists yet."}
        </p>
        <Link href="/transparency" className="font-label text-label-md text-brand-cyan">Open Transparency Center</Link>
      </section>

      <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg">Airdrop Rules &amp; FAQ</h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">Season 1 participation is open: earn verified points in the Mini App — no separate registration and no fee. Points are platform points, separate from the $AIME token.</p>
        <p className="font-body text-body-md text-dark-on-surface-variant">Eligibility needs an active account, verified points and a linked, ownership-verified Solana wallet. Bots, duplicate accounts and fake activity are excluded at snapshot.</p>
        <p className="font-body text-body-md text-dark-on-surface-variant">Allocation follows your share of eligible verified points under the approved tokenomics plan and available funding. Estimates are scenarios only — no amount, price or date is guaranteed. No snapshot or claim date is confirmed yet; rules publish before any snapshot.</p>
        <Link href="/app/help" className="font-label text-label-md text-brand-cyan">Full FAQ &amp; support</Link>
      </section>
    </div>
  );
}
