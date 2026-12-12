"use client";
import { useEffect, useState } from "react";
import WebsiteShell from "@/components/WebsiteShell";
import QrCode from "@/components/QrCode";

type SponsorStatus = {
  configured: boolean;
  address: string | null;
  balanceLamports: number | null;
  targetLamports: number;
  costLamports: { mintRent: number; treasuryAtaRent: number; fees: number; total: number };
  progressPercent: number | null;
  funded: boolean | null;
};

const sol = (lamports: number) =>
  (lamports / 1e9).toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0");

export default function Sponsor() {
  const [status, setStatus] = useState<SponsorStatus | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/sponsor")
      .then((r) => r.json())
      .then((j) => setStatus(j))
      .catch(() => setStatus(null));
  }, []);

  const address = status?.address ?? null;
  const progress = status?.progressPercent ?? null;

  return (
    <WebsiteShell>
      <section className="max-w-4xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">AIME · SOLANA MAINNET</span>
          <h1 className="font-headline text-headline-lg">Sponsor the AIME Token Deployment</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            AIME will be created on Solana Mainnet as a Token-2022 token with native
            metadata. The one-time creation cost is tiny, and the project owner&apos;s
            personal budget is ₹0 — so deployment waits for sponsorship or platform
            ad revenue. The token has <strong>not</strong> been created yet.
          </p>
        </div>

        <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Funding progress</h2>
          {status === null ? (
            <p className="font-body text-body-md text-dark-on-surface-variant">Loading live status…</p>
          ) : !status.configured || !address ? (
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Funding address coming soon. The owner has not published a receiving
              address yet — please do not send SOL to any address claiming to be
              AIME until it appears on this page.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-gutter-lg items-start">
                <QrCode value={`solana:${address}?amount=0.005&label=AIME%20deployment%20sponsorship`} size={180} />
                <div className="flex flex-col gap-gutter-sm min-w-0">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Solana Mainnet receiving address
                  </span>
                  <code className="font-body text-body-md break-all">{address}</code>
                  <button
                    type="button"
                    className="self-start px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-lg"
                    onClick={() => {
                      navigator.clipboard?.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
                    }}
                  >
                    {copied ? "Copied ✓" : "Copy address"}
                  </button>
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    {status.balanceLamports === null
                      ? "Live balance unavailable right now (RPC check failed) — progress unknown, not estimated."
                      : `Received so far: ${sol(status.balanceLamports)} SOL of ${sol(status.targetLamports)} SOL target (${progress?.toFixed(1)}%).`}
                  </p>
                  {status.funded && (
                    <p className="font-body text-body-md text-brand-lime">
                      Deployment cost covered. Creation still needs the owner&apos;s final approval.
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

        <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg">
          <h2 className="font-headline text-title-lg mb-2">Exact deployment cost</h2>
          <ul className="font-body text-body-md text-dark-on-surface-variant flex flex-col gap-1">
            <li>Mint account rent (Token-2022 + native metadata): {status ? sol(status.costLamports.mintRent) : "0.001295225"} SOL</li>
            <li>Treasury account rent: {status ? sol(status.costLamports.treasuryAtaRent) : "0.00076735"} SOL</li>
            <li>Transaction fees: {status ? sol(status.costLamports.fees) : "0.000025"} SOL</li>
            <li><strong>Total: {status ? sol(status.costLamports.total) : "0.002087575"} SOL</strong> · Funding target with buffer: 0.005 SOL</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg">
          <h2 className="font-headline text-title-lg mb-2">What sponsorship means</h2>
          <ul className="font-body text-body-md text-dark-on-surface-variant flex flex-col gap-1 list-disc pl-5">
            <li>Your contribution is a <strong>voluntary sponsorship</strong> of the one-time deployment cost.</li>
            <li>It gives you <strong>no ownership or control</strong> of AIME — no mint, freeze, or metadata authority. Those stay with the project owner.</li>
            <li><strong>No token return, profit, or reward is promised</strong> in exchange for sponsoring.</li>
            <li>Send only SOL on Solana Mainnet, only to the address shown on this page. We never ask for your seed phrase, private key, or OTP.</li>
            <li>Even after funding, token creation happens only after the owner&apos;s explicit final approval.</li>
          </ul>
        </div>
      </section>
    </WebsiteShell>
  );
}
