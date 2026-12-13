"use client";
import { useEffect, useState } from "react";
import WebsiteShell from "@/components/WebsiteShell";
import QrCode from "@/components/QrCode";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";

type SponsorStatus = {
  configured: boolean;
  address: string | null;
  balanceLamports: number | null;
  targetLamports: number;
  costLamports: { mintRent: number; treasuryAtaRent: number; fees: number; total: number };
  progressPercent: number | null;
  funded: boolean | null;
  campaignClosed: boolean | null;
};
type Ack = { display_name: string; message: string | null; created_at: string };

const sol = (lamports: number) =>
  (lamports / 1e9).toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0");

const cardCls =
  "rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg";
const linkCls = "underline text-brand-lime break-all";

export default function Sponsor() {
  const [status, setStatus] = useState<SponsorStatus | null>(null);
  const [copied, setCopied] = useState(false);
  const [acks, setAcks] = useState<Ack[]>([]);
  const [ackName, setAckName] = useState("");
  const [ackMessage, setAckMessage] = useState("");
  const [ackConsent, setAckConsent] = useState(false);
  const [ackMsg, setAckMsg] = useState("");

  useEffect(() => {
    fetch("/api/sponsor")
      .then((r) => r.json())
      .then((j) => setStatus(j))
      .catch(() => setStatus(null));
    fetch("/api/sponsor/acknowledge")
      .then((r) => r.json())
      .then((j) => setAcks(j.sponsors ?? []))
      .catch(() => setAcks([]));
  }, []);

  async function submitAck() {
    setAckMsg("");
    try {
      const r = await fetch("/api/sponsor/acknowledge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          displayName: ackName,
          message: ackMessage,
          consentToPublish: ackConsent,
          website: "",
        }),
      });
      const j = await r.json().catch(() => ({}));
      setAckMsg(j.message ?? (r.ok ? "Thank you!" : "Could not save. Try later."));
      if (r.ok) { setAckName(""); setAckMessage(""); setAckConsent(false); }
    } catch {
      setAckMsg("Network error. Try later.");
    }
  }

  const address = status?.address ?? null;
  const progress = status?.progressPercent ?? null;
  const closed = Boolean(AIME_MINT_ADDRESS) || status?.campaignClosed === true;

  return (
    <WebsiteShell>
      <section className="max-w-4xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-start gap-gutter-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/designer/aime-coin.png" alt="AIME logo" className="w-20 h-20 rounded-2xl border border-dark-outline-variant" />
          <div>
            <span className="font-label text-label-sm text-brand-lime">AIME · SOLANA MAINNET</span>
            <h1 className="font-headline text-headline-lg">AIME Token — Created on Solana Mainnet ✅</h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              AIME is a Telegram rewards ecosystem: users earn AIME Points from tasks,
              games, rewarded ads and referrals in the live Mini App, and a future
              revenue-funded airdrop is planned under published rules — rewards from real revenue
              earnings. The AIME token was created on Solana Mainnet on 13 December
              2026 as a Token-2022 token with native metadata (name, symbol and logo
              on-chain), supply 1,000,000,000 AIME, 9 decimals. Official mint address: 
              <code className="break-all">HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9</code>. The deployment sponsorship
              campaign is closed — no further sponsorship is needed or accepted for
              token creation.
            </p>
          </div>
        </div>

        <div className={cardCls}>
          <h2 className="font-headline text-title-lg mb-2">Verify the project</h2>
          <ul className="font-body text-body-md text-dark-on-surface-variant flex flex-col gap-1 list-disc pl-5">
            <li>Telegram bot (live): <a className={linkCls} href="https://t.me/OfficialAimeBot" target="_blank" rel="noreferrer">t.me/OfficialAimeBot</a></li>
            <li>Source code: <a className={linkCls} href="https://github.com/Shivamgarg581/AIME" target="_blank" rel="noreferrer">github.com/Shivamgarg581/AIME</a> (private repository — link works for the owner and invited collaborators; it is not publicly browsable)</li>
            <li>Official mint on Solana Explorer: <a className={linkCls} href="https://explorer.solana.com/address/HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9" target="_blank" rel="noreferrer">explorer.solana.com/address/HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9</a></li>
            <li>Official mint on Solscan: <a className={linkCls} href="https://solscan.io/token/HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9" target="_blank" rel="noreferrer">solscan.io/token/HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9</a></li>
            <li>Announcements channel: <a className={linkCls} href="https://t.me/aime_announcements" target="_blank" rel="noreferrer">t.me/aime_announcements</a> · Community group: <a className={linkCls} href="https://t.me/aimecommunity" target="_blank" rel="noreferrer">t.me/aimecommunity</a></li>
            {address && (
              <li>Owner wallet on Solana Explorer: <a className={linkCls} href={`https://explorer.solana.com/address/${address}`} target="_blank" rel="noreferrer">explorer.solana.com/address/{address}</a></li>
            )}
          </ul>
        </div>

        <div className={`${cardCls} flex flex-col gap-gutter-md`}>
          <h2 className="font-headline text-title-lg">Deployment sponsorship — closed</h2>
          {status === null ? (
            <p className="font-body text-body-md text-dark-on-surface-variant">Loading live status…</p>
          ) : !status.configured || !address ? (
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Funding address coming soon. Please do not send SOL to any address
              claiming to be AIME until it appears on this page.
            </p>
          ) : closed ? (
            <div className="flex flex-col gap-gutter-sm">
              <p className="font-body text-body-lg text-brand-lime">
                ✅ The token deployment sponsorship campaign is closed. The current wallet balance is not a total of sponsorship received. No further payment is requested for token creation.
              </p>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                No further sponsorship is needed. The token was created after the
                owner&apos;s explicit final approval in Phantom. Official mint: 
                <code className="break-all">HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9</code>
              </p>
              <code className="font-body text-body-md break-all">{address}</code>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-gutter-lg items-start">
                <QrCode value={`solana:${address}?amount=0.005&label=AIME%20deployment%20sponsorship`} size={180} />
                <div className="flex flex-col gap-gutter-sm min-w-0">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Verified Solana Mainnet receiving address (owner wallet)
                  </span>
                  <code className="font-body text-body-md break-all">{address}</code>
                  <div className="flex flex-wrap gap-gutter-sm">
                    <button
                      type="button"
                      className="px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-lg"
                      onClick={() => {
                        navigator.clipboard?.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
                      }}
                    >
                      {copied ? "Copied ✓" : "Copy address"}
                    </button>
                    <a className="px-gutter-lg py-gutter-sm rounded-full border border-dark-outline-variant font-label text-label-lg"
                      href={`https://explorer.solana.com/address/${address}`} target="_blank" rel="noreferrer">
                      View on Solana Explorer
                    </a>
                  </div>
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    {status.balanceLamports === null
                      ? "Live balance unavailable right now (RPC check failed) — progress unknown, not estimated."
                      : `Received so far: ${sol(status.balanceLamports)} SOL of ${sol(status.targetLamports)} SOL target (${progress?.toFixed(1)}%). Balance is read live from Solana Mainnet.`}
                  </p>
                  {status.funded && (
                    <p className="font-body text-body-md text-brand-lime">
                      Exact deployment cost already covered. Creation still needs the owner&apos;s final approval.
                    </p>
                  )}
                </div>
              </div>
              {progress !== null && (
                <div className="h-3 rounded-full bg-dark-surface border border-dark-outline-variant overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-brand-lime" style={{ width: `${progress}%` }} />
                </div>
              )}
            </>
          )}
        </div>

        <div className={cardCls}>
          <h2 className="font-headline text-title-lg mb-2">Development progress</h2>
          <ul className="font-body text-body-md text-dark-on-surface-variant flex flex-col gap-1 list-disc pl-5">
            <li>✅ Telegram bot live — <a className={linkCls} href="https://t.me/OfficialAimeBot" target="_blank" rel="noreferrer">@OfficialAimeBot</a> with Open menu button and commands</li>
            <li>✅ Telegram Mini App live — onboarding, Earn Hub, 15 games, referrals, rewarded ads</li>
            <li>✅ Owner admin dashboard — revenue, tasks, seasons, and token management with Phantom approval signing</li>
            <li>✅ Token infrastructure ready — Token-2022 creation scripts, security audit, exact cost calculation, deployment preview</li>
            <li>✅ Token created on Solana Mainnet (13 Dec 2026) — mint <code className="break-all">HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9</code></li>
          </ul>
        </div>

        <div className={cardCls}>
          <h2 className="font-headline text-title-lg mb-2">Exact deployment cost (Solana Mainnet)</h2>
          <table className="w-full font-body text-body-md tabular-nums">
            <tbody>
              <tr className="border-b border-dark-outline-variant">
                <td className="py-2">Mint account rent (375 bytes — Token-2022 + Metadata Pointer + native metadata)</td>
                <td className="py-2 text-right">{status ? sol(status.costLamports.mintRent) : "0.001295225"} SOL</td>
              </tr>
              <tr className="border-b border-dark-outline-variant">
                <td className="py-2">Treasury associated token account rent (170 bytes)</td>
                <td className="py-2 text-right">{status ? sol(status.costLamports.treasuryAtaRent) : "0.00076735"} SOL</td>
              </tr>
              <tr className="border-b border-dark-outline-variant">
                <td className="py-2">Transaction fees (5 signatures, 2 transactions)</td>
                <td className="py-2 text-right">{status ? sol(status.costLamports.fees) : "0.000025"} SOL</td>
              </tr>
              <tr className="font-bold">
                <td className="py-2">Total exact cost (no protocol fee — native metadata)</td>
                <td className="py-2 text-right">{status ? sol(status.costLamports.total) : "0.002087575"} SOL</td>
              </tr>
              <tr>
                <td className="py-2">Funding target (with buffer for fee variance)</td>
                <td className="py-2 text-right">0.005 SOL</td>
              </tr>
            </tbody>
          </table>
          <p className="font-body text-body-sm text-dark-on-surface-variant mt-2">
            Rent is locked in the token accounts (effectively permanent for a live token).
            Figures verified against live mainnet RPC; the dashboard re-checks them before signing.
          </p>
        </div>

        <div className={cardCls}>
          <h2 className="font-headline text-title-lg mb-2">Sponsorship terms</h2>
          <ul className="font-body text-body-md text-dark-on-surface-variant flex flex-col gap-1 list-disc pl-5">
            <li>Your contribution is a <strong>voluntary sponsorship</strong> of the one-time deployment cost — it is not an investment.</li>
            <li>It gives you <strong>no ownership, control, or investment rights</strong> in AIME — no mint, freeze, or metadata authority, no equity, no revenue share. Those stay with the project owner.</li>
            <li><strong>No token return, profit, allocation, or reward is promised</strong> in exchange for sponsoring. AIME Points and any future airdrop follow published rules for all users equally.</li>
            <li>Send only SOL on Solana Mainnet, only to the address shown on this page. We never ask for your seed phrase, private key, or OTP — anyone who does is a scammer.</li>
            <li>The campaign closes automatically once 0.005 SOL is received. Even after funding, token creation happens only after the owner&apos;s explicit final approval.</li>
          </ul>
        </div>

        <div className={`${cardCls} flex flex-col gap-gutter-md`}>
          <h2 className="font-headline text-title-lg">Sponsor acknowledgment (optional)</h2>
          {acks.length > 0 ? (
            <ul className="font-body text-body-md flex flex-col gap-gutter-sm">
              {acks.map((a, i) => (
                <li key={i} className="border-b border-dark-outline-variant pb-2">
                  <strong>{a.display_name}</strong>
                  {a.message ? <span className="text-dark-on-surface-variant"> — {a.message}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-body text-body-md text-dark-on-surface-variant">
              No published acknowledgments yet. Sponsors who consent and are approved by the owner will be thanked here.
            </p>
          )}
          <div className="grid gap-gutter-md md:grid-cols-2">
            <input
              className="rounded-xl bg-dark-surface border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              placeholder="Your name / handle (max 60 chars)"
              maxLength={60}
              value={ackName}
              onChange={(e) => setAckName(e.target.value)}
            />
            <input
              className="rounded-xl bg-dark-surface border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              placeholder="Short message (optional, max 280 chars)"
              maxLength={280}
              value={ackMessage}
              onChange={(e) => setAckMessage(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-gutter-sm font-label text-label-md">
            <input type="checkbox" checked={ackConsent} onChange={(e) => setAckConsent(e.target.checked)} />
            I consent to publishing my name and message on this page (after owner review)
          </label>
          <button
            type="button"
            disabled={!ackName.trim()}
            onClick={submitAck}
            className="self-start px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-lg disabled:opacity-50"
          >
            Submit acknowledgment
          </button>
          {ackMsg && <p className="font-label text-label-md text-brand-lime">{ackMsg}</p>}
        </div>
      </section>
    </WebsiteShell>
  );
}
