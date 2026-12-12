"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, StatusPill, inputCls, labelCls, primaryBtnCls, ghostBtnCls } from "@/components/admin-ui";

/** Owner token dashboard. Read-only + wallet connect; NEVER broadcasts a
 *  mainnet transaction from the web. Execution stays in the approval-gated
 *  secure script (scripts/token, docs/TOKEN.md). Token NOT deployed yet. */
const MAINNET_RPC = (process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "").includes("mainnet")
  ? process.env.NEXT_PUBLIC_SOLANA_RPC_URL!
  : "https://api.mainnet-beta.solana.com";
const sol = (lamports: number) => (lamports / 1e9).toFixed(8).replace(/0+$/, "").replace(/\.$/, ".0");

export default function AdminToken() {
  const api = useApi<any>("/api/admin/token");
  const [wallet, setWallet] = useState<{ name: string; address: string } | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [walletMsg, setWalletMsg] = useState("");
  const [supply, setSupply] = useState("1000000000");
  const [decimals, setDecimals] = useState(9);
  const [approved, setApproved] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function connect(name: "Phantom" | "Solflare") {
    setWalletMsg("");
    const provider = name === "Phantom" ? (window as any).solana : (window as any).solflare;
    if (!provider) { setWalletMsg(`${name} wallet not found in this browser. Install ${name} and retry — never enter your recovery phrase anywhere.`); return; }
    try {
      const res = await provider.connect();
      const address = (res?.publicKey ?? provider.publicKey)?.toString();
      if (!address) throw new Error("no public key returned");
      setWallet({ name, address });
      const r = await fetch(MAINNET_RPC, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] }),
      });
      const j = await r.json();
      setBalance(typeof j?.result?.value === "number" ? j.result.value : null);
    } catch { setWalletMsg(`${name} connection was cancelled or failed. Nothing was signed.`); }
  }

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data, c = d.costLamports, cfg = d.config;
  const supplyNum = Number(supply.replace(/,/g, ""));
  const supplyValid = Number.isFinite(supplyNum) && supplyNum > 0 && Number.isInteger(supplyNum);
  const decimalsValid = decimals >= 0 && decimals <= 18;
  const funded = balance !== null && balance >= c.total;
  const blockers = [
    !wallet && "Connect Phantom or Solflare wallet",
    wallet && balance === null && "Balance could not be read from mainnet RPC",
    wallet && balance !== null && !funded && `Insufficient SOL: short by ${sol(c.total - balance)} SOL`,
    !supplyValid && "Enter a valid whole-number supply",
    !decimalsValid && "Decimals must be 0–18",
    !approved && "Tick the supply approval checkbox",
  ].filter(Boolean) as string[];
  const rows: [string, number][] = [
    ["Mint account rent (375 bytes, incl. native metadata)", c.mintRent],
    ["Treasury ATA rent (170 bytes, Token-2022)", c.ataRent],
    ["Transaction fees (5 signatures)", c.fees],
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <Panel title="AIME Token — Solana Mainnet">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <StatusPill status="planned" />
          <span className="font-label text-label-md">Not deployed yet — no mint address exists. Network: Solana Mainnet (read-only checks).</span>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          This dashboard never broadcasts a mainnet transaction and never asks for a private key or recovery phrase.
          Creation runs only through the approval-gated secure script after funding + your explicit approval.
        </p>
      </Panel>

      <Panel title="Owner Wallet (Phantom / Solflare)">
        <div className="flex flex-wrap gap-gutter-md">
          <button className={primaryBtnCls} onClick={() => connect("Phantom")}>Connect Phantom</button>
          <button className={ghostBtnCls} onClick={() => connect("Solflare")}>Connect Solflare</button>
        </div>
        {walletMsg && <p className="font-label text-label-md text-warning">{walletMsg}</p>}
        {wallet ? (
          <div className="font-body text-body-md flex flex-col gap-gutter-xs">
            <span>{wallet.name} connected: <span className="font-mono break-all">{wallet.address}</span></span>
            <span>Mainnet balance: {balance === null ? "unavailable" : `${sol(balance)} SOL`}</span>
            <span className={funded ? "text-success" : "text-warning"}>
              {balance === null ? "Funding check unavailable."
                : funded ? "Enough SOL for Token-2022 creation."
                : `Short by ${sol(c.total - balance)} SOL for creation (recommended funding: ${sol(c.recommendedFunding)} SOL).`}
            </span>
          </div>
        ) : <p className="font-body text-body-md text-dark-on-surface-variant">No wallet connected. Connecting only shares your public address.</p>}
      </Panel>

      <Panel title="Sponsorship">
        <p className="font-body text-body-md">
          <StatusPill status="pending" /> No active free mainnet sponsorship program found, and no sponsor is connected.
        </p>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Real options: a community sponsor of {sol(c.recommendedFunding)} SOL (about ₹27), Superteam Earn bounty earnings, or AIME Monetag ad revenue (first $5 payout). Personal investment stays ₹0.
          Fee-payer separation is built in: a sponsor can pay rent/fees while your wallet keeps mint, freeze and metadata
          authority — paying fees gives a sponsor zero ownership. Details in docs/TOKEN.md in the repo.
        </p>
      </Panel>

      <Panel title="Token Configuration (not final until you approve)">
        <div className="flex items-center gap-gutter-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cfg.image} alt="AIME logo" className="w-20 h-20 rounded-2xl border border-dark-outline-variant" />
          <div className="font-body text-body-md">
            <p><b>{cfg.name}</b> ({cfg.symbol}) — {cfg.standard} · {cfg.extensionsEnabled.join(" + ")} only</p>
            <p className="text-dark-on-surface-variant">Disabled: {cfg.extensionsDisabled.join(", ")}</p>
            <p className="text-dark-on-surface-variant">{cfg.description}</p>
            <p className="text-dark-on-surface-variant">Website: {cfg.externalUrl} · Metadata: {cfg.metadataUri}</p>
          </div>
        </div>
        <div className="grid gap-gutter-md md:grid-cols-2">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Total supply (AIME)</label>
            <input className={`${inputCls} tabular-nums`} value={supply} onChange={(e) => { setSupply(e.target.value); setApproved(false); }} />
            {!supplyValid && <span className="font-label text-label-sm text-warning">Enter a positive whole number.</span>}
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Decimals</label>
            <input type="number" min={0} max={18} className={`${inputCls} tabular-nums`} value={decimals}
              onChange={(e) => { setDecimals(Number(e.target.value)); setApproved(false); }} />
          </div>
        </div>
        <label className="flex items-center gap-gutter-sm font-label text-label-md">
          <input type="checkbox" checked={approved} disabled={!supplyValid || !decimalsValid}
            onChange={(e) => setApproved(e.target.checked)} />
          I approve supply {supplyValid ? supplyNum.toLocaleString("en-US") : "—"} AIME with {decimals} decimals as final
        </label>
      </Panel>

      <Panel title="Exact Deployment Cost">
        <table className="w-full font-body text-body-md tabular-nums">
          <tbody>
            {rows.map(([label, v]) => (
              <tr key={label} className="border-b border-dark-outline-variant">
                <td className="py-2">{label}</td><td className="py-2 text-right">{sol(v)} SOL</td>
              </tr>
            ))}
            <tr className="font-bold"><td className="py-2">Total (metadata included in mint, no protocol fee)</td><td className="py-2 text-right">~{sol(c.total)} SOL</td></tr>
            <tr><td className="py-2">Recommended funding</td><td className="py-2 text-right">{sol(c.recommendedFunding)} SOL</td></tr>
          </tbody>
        </table>
      </Panel>

      <Panel title="Transaction Preview">
        <ol className="list-decimal ml-5 font-body text-body-md flex flex-col gap-gutter-xs">
          <li>Create Token-2022 mint account ({decimals} decimals, authority = your wallet)</li>
          <li>Initialize Metadata Pointer + native token metadata (name, symbol, logo URI)</li>
          <li>Create treasury associated token account</li>
          <li>Mint {supplyValid ? supplyNum.toLocaleString("en-US") : "—"} AIME to treasury</li>
          <li>Verify on Solana Explorer; authorities stay with you (no revocation without your approval)</li>
        </ol>
        {blockers.length > 0 && (
          <ul className="font-label text-label-md text-warning flex flex-col gap-gutter-xs">
            {blockers.map((b) => <li key={b}>• {b}</li>)}
          </ul>
        )}
        <button className={primaryBtnCls} disabled={blockers.length > 0} onClick={() => setShowConfirm(true)}>
          Approve Cryptocurrency Creation
        </button>
      </Panel>

      <Panel title="Compatibility (metadata-only Token-2022)">
        <ul className="font-body text-body-md flex flex-col gap-gutter-xs">
          {(d.compatibility ?? []).map((line: string) => <li key={line}>• {line}</li>)}
        </ul>
      </Panel>

      <Panel title="Funding Progress (Monetag Revenue)">
        {d.funding ? (
          <div className="font-body text-body-md flex flex-col gap-gutter-xs">
            <span>Estimated pending ad revenue: ${d.funding.estimatedPendingUsd.toFixed(4)} USD (not settled)</span>
            <span>Settled revenue: ${d.funding.settledUsd.toFixed(2)} USD</span>
            <span>Monetag minimum payout: ${d.funding.monetagPayoutThresholdUsd} — progress {d.funding.payoutProgressPercent.toFixed(1)}%</span>
            <span className="text-dark-on-surface-variant">
              Deployment target {d.funding.targetSol} SOL. USD-to-SOL conversion is manual (exchange rate + KYC);
              estimated revenue is not guaranteed and never counts as settled until payout is recorded.
            </span>
          </div>
        ) : <p className="font-body text-body-md text-dark-on-surface-variant">Revenue data unavailable (database not connected).</p>}
      </Panel>

      <Panel title="Official Token Address">
        <p className="font-body text-body-md text-dark-on-surface-variant">Not deployed yet. The mint address and Explorer link will appear here after creation.</p>
        <button className={ghostBtnCls} disabled>View on Solana Explorer</button>
      </Panel>

      <Panel title="Treasury & Allocations (UNAPPROVED)">
        <table className="w-full font-body text-body-md tabular-nums">
          <tbody>
            {Object.entries(d.allocationsUnapproved).map(([k, v]: any) => (
              <tr key={k} className="border-b border-dark-outline-variant">
                <td className="py-2">{k}</td><td className="py-2 text-right">{v}%</td>
                <td className="py-2 text-right">{supplyValid ? Math.round(supplyNum * v / 100).toLocaleString("en-US") : "—"} AIME</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="font-label text-label-sm text-warning">Placeholder percentages only — not approved, not published, no distribution without your approval.</p>
      </Panel>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-gutter-lg z-50">
          <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg max-w-md flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Final Confirmation</h2>
            <p className="font-body text-body-md">
              Nothing will be broadcast from this web page. Creation executes only via the secure script
              (scripts/token) with your explicit approval, simulating first and verifying mainnet.
              Supply {supplyNum.toLocaleString("en-US")} AIME, cost ~{sol(c.total)} SOL from the fee-payer,
              authorities remain with your wallet {wallet?.address}.
            </p>
            <div className="flex gap-gutter-md">
              <button className={ghostBtnCls} onClick={() => setShowConfirm(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
