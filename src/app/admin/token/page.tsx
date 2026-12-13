"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, StatusPill, inputCls, labelCls, primaryBtnCls, ghostBtnCls } from "@/components/admin-ui";

/** Owner token dashboard. Creation is approved by the owner signing in
 *  Phantom: the server only prepares unsigned/partially-signed Token-2022
 *  transactions (/api/admin/token/prepare) and never sees a private key.
 *  Nothing broadcasts until the owner confirms in Phantom. */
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
  const [signing, setSigning] = useState("");
  const [signError, setSignError] = useState("");
  const [resumeMint, setResumeMint] = useState("HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9");
  const [result, setResult] = useState<{ mint: string; treasuryAta: string; tx1?: string; tx2?: string } | null>(null);

  async function connect(name: "Phantom" | "Solflare") {
    setWalletMsg("");
    const provider = name === "Phantom" ? (window as any).solana : (window as any).solflare;
    if (!provider) { setWalletMsg(`${name} wallet not found in this browser. Install ${name} and retry — never enter your recovery phrase anywhere.`); return; }
    try {
      const res = await provider.connect();
      const address = (res?.publicKey ?? provider.publicKey)?.toString();
      if (!address) throw new Error("no public key returned");
      setWallet({ name, address });
      // Server-side balance read (public RPC blocks some browsers).
      const r = await fetch("/api/sponsor");
      const j = await r.json().catch(() => null);
      setBalance(typeof j?.balanceLamports === "number" ? j.balanceLamports : null);
    } catch { setWalletMsg(`${name} connection was cancelled or failed. Nothing was signed.`); }
  }

  async function approveInWallet() {
    setSignError("");
    const provider = wallet?.name === "Solflare" ? (window as any).solflare : (window as any).solana;
    if (!provider?.signAndSendTransaction) { setSignError("Wallet cannot sign transactions. Use Phantom."); return; }
    try {
      setSigning("Preparing transactions on server…");
      const { postJson } = await import("@/components/ui");
      const prep = await postJson("/api/admin/token/prepare", {
        supply: supply.replace(/,/g, ""), decimals, ownerAddress: wallet?.address,
      });
      if (!prep.json.ok) throw new Error(prep.json.message ?? "Prepare failed");
      const { Transaction, Connection } = await import("@solana/web3.js");
      const connection = new Connection(MAINNET_RPC, "confirmed");
      const mint = prep.json.mintAddress as string;
      setResult({ mint, treasuryAta: prep.json.treasuryAta });
      setSigning("Approve Tx1 (create mint + metadata) in Phantom…");
      const tx1 = Transaction.from(Uint8Array.from(atob(prep.json.tx1), (ch) => ch.charCodeAt(0)));
      const sent1 = await provider.signAndSendTransaction(tx1);
      const sig1 = sent1.signature as string;
      setResult((r) => ({ ...(r ?? { mint, treasuryAta: prep.json.treasuryAta }), tx1: sig1 }));
      setSigning("Tx1 sent — waiting for confirmation…");
      const conf1 = await connection.confirmTransaction(
        { signature: sig1, blockhash: prep.json.blockhash, lastValidBlockHeight: prep.json.lastValidBlockHeight },
        "confirmed",
      );
      if (conf1.value.err) throw new Error(`Tx1 failed on-chain: ${JSON.stringify(conf1.value.err)}`);
      // Fresh Tx2 blockhash (the prepared one may have expired).
      setSigning("Preparing Tx2 (treasury + mint supply)…");
      const prep2 = await postJson("/api/admin/token/prepare", {
        supply: supply.replace(/,/g, ""), decimals, ownerAddress: wallet?.address,
        refreshTx2: { mintAddress: mint },
      });
      if (!prep2.json.ok) throw new Error(prep2.json.message ?? "Tx2 prepare failed — mint exists, retry Tx2 from scripts/token.");
      setSigning("Approve Tx2 (treasury account + mint supply) in Phantom…");
      const tx2 = Transaction.from(Uint8Array.from(atob(prep2.json.tx2), (ch) => ch.charCodeAt(0)));
      const sent2 = await provider.signAndSendTransaction(tx2);
      const sig2 = sent2.signature as string;
      setResult((r) => ({ ...(r ?? { mint, treasuryAta: prep.json.treasuryAta }), tx2: sig2 }));
      setSigning("Tx2 sent — waiting for confirmation…");
      const conf2 = await connection.confirmTransaction(
        { signature: sig2, blockhash: prep2.json.blockhash, lastValidBlockHeight: prep2.json.lastValidBlockHeight },
        "confirmed",
      );
      if (conf2.value.err) throw new Error(`Tx2 failed on-chain: ${JSON.stringify(conf2.value.err)}`);
      setSigning("Done — AIME created on Solana Mainnet.");
      setShowConfirm(false);
    } catch (e: any) {
      setSigning("");
      setSignError(
        e?.code === 4001 || /reject/i.test(String(e?.message ?? ""))
          ? "You rejected the transaction in Phantom. Nothing was broadcast for that step."
          : `Signing failed: ${e?.message ?? e}. Check the signatures below before retrying — do not create a second mint if Tx1 already confirmed.`,
      );
    }
  }

  async function resumeTx2() {
    setSignError("");
    const provider = (window as any).solana;
    if (!provider?.signAndSendTransaction) { setSignError("Connect Phantom first."); return; }
    try {
      setSigning("Preparing Tx2 (treasury + mint supply)…");
      const { postJson } = await import("@/components/ui");
      const prep2 = await postJson("/api/admin/token/prepare", {
        supply: supply.replace(/,/g, ""), decimals, ownerAddress: wallet?.address,
        refreshTx2: { mintAddress: resumeMint.trim() },
      });
      if (!prep2.json.ok) throw new Error(prep2.json.message ?? "Tx2 prepare failed");
      const { Transaction } = await import("@solana/web3.js");
      setSigning("Approve Tx2 in Phantom…");
      const tx2 = Transaction.from(Uint8Array.from(atob(prep2.json.tx2), (ch) => ch.charCodeAt(0)));
      const sent2 = await provider.signAndSendTransaction(tx2);
      setResult({ mint: resumeMint.trim(), treasuryAta: prep2.json.treasuryAta, tx2: sent2.signature });
      setSigning("Tx2 sent. AIME supply minted to treasury — verify on Explorer below.");
    } catch (e: any) {
      setSigning("");
      setSignError(`Tx2 failed: ${e?.message ?? e}`);
    }
  }

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data, c = d.costLamports, cfg = d.config;
  const supplyNum = Number(supply.replace(/,/g, ""));
  const supplyValid = Number.isFinite(supplyNum) && supplyNum > 0 && Number.isInteger(supplyNum);
  const decimalsValid = decimals >= 0 && decimals <= 18;
  const ownerAddress: string = d.ownerAddress;
  const isOwner = !!wallet && wallet.address === ownerAddress;
  const funded = balance !== null && balance >= c.recommendedFunding;
  const blockers = [
    d.mintAddress && "Token already created — do not create a second mint",
    !wallet && "Connect Phantom wallet",
    wallet && !isOwner && `Connected wallet is not the owner address ${ownerAddress}`,
    wallet && balance === null && "Balance could not be read from mainnet RPC",
    wallet && balance !== null && !funded && `Insufficient SOL: short by ${sol(c.recommendedFunding - balance)} SOL of the ${sol(c.recommendedFunding)} SOL funding target (exact cost ${sol(c.total)} SOL)`,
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
          <StatusPill status={d.mintAddress ? "active" : "planned"} />
          <span className="font-label text-label-md">{d.mintAddress ? `Created on Solana Mainnet. Mint: ${d.mintAddress}` : "Not deployed yet — no mint address exists."} Network: Solana Mainnet.</span>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Owner authority + treasury + funding address: <span className="font-mono break-all">{ownerAddress}</span>.
          Nothing broadcasts until you approve in Phantom; this dashboard never asks for a private key or recovery phrase.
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
            {!isOwner && <span className="text-warning">⚠️ This is not the owner wallet ({ownerAddress}). Connect the owner Phantom wallet to approve creation.</span>}
            <span className={funded ? "text-success" : "text-warning"}>
              {balance === null ? "Funding check unavailable."
                : funded ? `Funded: balance covers the ${sol(c.recommendedFunding)} SOL target (exact cost ${sol(c.total)} SOL).`
                : `Short by ${sol(c.recommendedFunding - balance)} SOL of the ${sol(c.recommendedFunding)} SOL funding target (exact cost ${sol(c.total)} SOL).`}
            </span>
          </div>
        ) : <p className="font-body text-body-md text-dark-on-surface-variant">No wallet connected. Connecting only shares your public address.</p>}
      </Panel>

      {!d.deployed && (<>
      <Panel title="Sponsorship">
        <p className="font-body text-body-md">
          <StatusPill status={d.mintAddress ? "active" : "pending"} /> {d.mintAddress ? "Deployment sponsorship campaign closed — token created." : "No active free mainnet sponsorship program found, and no sponsor is connected."}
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

      <Panel title={d.deployed ? "Historical creation preview — locked" : "Transaction Preview"}>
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
        <button className={primaryBtnCls} disabled={d.deployed || blockers.length > 0 || !!signing} onClick={() => setShowConfirm(true)}>
          {d.deployed ? "Already deployed — creation locked" : "Approve in Phantom"}
        </button>
        {signing && <p className="font-label text-label-md">{signing}</p>}
        {signError && <p className="font-label text-label-md text-warning">{signError}</p>}
        {result && (
          <div className="font-body text-body-md flex flex-col gap-gutter-xs">
            <span>Mint: <a className="underline break-all" href={`https://explorer.solana.com/address/${result.mint}`} target="_blank" rel="noreferrer">{result.mint}</a></span>
            <span>Treasury ATA: <span className="font-mono break-all">{result.treasuryAta}</span></span>
            {result.tx1 && <span>Tx1: <a className="underline break-all" href={`https://explorer.solana.com/tx/${result.tx1}`} target="_blank" rel="noreferrer">{result.tx1}</a></span>}
            {result.tx2 && <span>Tx2: <a className="underline break-all" href={`https://explorer.solana.com/tx/${result.tx2}`} target="_blank" rel="noreferrer">{result.tx2}</a></span>}
          </div>
        )}
      </Panel>

      <Panel title="Resume Tx2 (mint already created)">
        <p className="font-body text-body-md text-dark-on-surface-variant">If Tx1 confirmed but confirmation polling stalled, enter the mint address and finish Tx2 (treasury + supply). Do not create a second mint.</p>
        <input className={inputCls} value={resumeMint} onChange={(e) => setResumeMint(e.target.value)} />
        <button className={primaryBtnCls} onClick={resumeTx2} disabled={!wallet}>Finish Tx2 in Phantom</button>
        {signing && <p className="font-body text-body-md">{signing}</p>}
        {signError && <p className="font-body text-body-md text-red-400">{signError}</p>}
        {result && <p className="font-mono break-all text-body-md">Mint: {result.mint}<br/>Treasury: {result.treasuryAta}{result.tx2 && <><br/>Tx2: {result.tx2}</>}</p>}
      </Panel>

      </>)}
      {d.deployed && <Panel title="Existing AIME token — creation disabled">
        <p className="font-body text-body-md text-dark-on-surface-variant">
          The Mainnet mint is already published. New mint creation, resumed issuance and
          treasury minting are disabled. Public claims and trading are separate milestones.
        </p>
        <p className="font-mono text-body-md break-all mt-3">{d.mintAddress}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a className={ghostBtnCls} href={`https://explorer.solana.com/address/${d.mintAddress}`} target="_blank" rel="noopener noreferrer">Verify mint</a>
          <a className={ghostBtnCls} href="/tokenomics">Tokenomics</a>
        </div>
      </Panel>}
      <Panel title="Compatibility (metadata-only Token-2022)">
        <ul className="font-body text-body-md flex flex-col gap-gutter-xs">
          {(d.compatibility ?? []).map((line: string) => <li key={line}>• {line}</li>)}
        </ul>
      </Panel>

      <Panel title="Ad revenue overview — separate from trading liquidity">
        {d.funding ? (
          <div className="font-body text-body-md flex flex-col gap-gutter-xs">
            <span>Estimated pending ad revenue: ${d.funding.estimatedPendingUsd.toFixed(4)} USD (not settled)</span>
            <span>Settled revenue: ${d.funding.settledUsd.toFixed(2)} USD</span>
            <span>Monetag minimum payout: ${d.funding.monetagPayoutThresholdUsd} — progress {d.funding.payoutProgressPercent.toFixed(1)}%</span>
            <span className="text-dark-on-surface-variant">
              Historical deployment target {d.funding.targetSol} SOL — not the trading-liquidity budget. USD-to-SOL conversion is manual (exchange rate + KYC);
              estimated revenue is based on real settled revenue and never counts as settled until payout is recorded.
            </span>
          </div>
        ) : <p className="font-body text-body-md text-dark-on-surface-variant">Revenue data unavailable (database not connected).</p>}
      </Panel>

      <Panel title="Official Token Address">
        {d.mintAddress ? (<>
          <p className="font-body text-body-md font-mono break-all">{d.mintAddress}</p>
          <a className={ghostBtnCls} href={`https://explorer.solana.com/address/${d.mintAddress}`} target="_blank" rel="noreferrer">View on Solana Explorer</a>
          <a className={ghostBtnCls} href={`https://solscan.io/token/${d.mintAddress}`} target="_blank" rel="noreferrer">View on Solscan</a>
        </>) : (<>
          <p className="font-body text-body-md text-dark-on-surface-variant">Not deployed yet. The mint address and Explorer link will appear here after creation.</p>
          <button className={ghostBtnCls} disabled>View on Solana Explorer</button>
        </>)}
      </Panel>

      <Panel title="Approved tokenomics plan — no transfers yet">
        <table className="w-full font-body text-body-md tabular-nums">
          <tbody>
            {Object.entries(d.allocationsApproved ?? d.allocationsUnapproved ?? {}).map(([k, v]: any) => (
              <tr key={k} className="border-b border-dark-outline-variant">
                <td className="py-2">{k}</td><td className="py-2 text-right">{v}%</td>
                <td className="py-2 text-right">{supplyValid ? Math.round(supplyNum * v / 100).toLocaleString("en-US") : "—"} AIME</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="font-label text-label-sm text-warning">Owner-approved allocation policy only. This display does not mean tokens are transferred, vested on-chain or released. Each treasury transaction requires separate approval.</p>
      </Panel>

      {showConfirm && !d.deployed && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-gutter-lg z-50">
          <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg max-w-md flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Final Preview — Approve AIME Creation</h2>
            <div className="font-body text-body-md flex flex-col gap-gutter-xs">
              <span>Token: AIME (AIME) · Token-2022 · Solana Mainnet</span>
              <span>Supply: {supplyNum.toLocaleString("en-US")} AIME · Decimals: {decimals}</span>
              <span>Extensions: Metadata Pointer + Native Token Metadata only (no transfer fee/hook, no permanent delegate)</span>
              <span>Mint / freeze / metadata authority: <span className="font-mono break-all">{ownerAddress}</span></span>
              <span>Treasury: associated token account of the owner wallet (derived from the new mint at signing)</span>
              <span>Exact cost: {sol(c.total)} SOL (mint rent {sol(c.mintRent)} + ATA rent {sol(c.ataRent)} + fees {sol(c.fees)}), paid by your wallet</span>
              <span>Phantom will ask you to approve 2 transactions: Tx1 create mint + metadata, Tx2 treasury + mint supply. This is irreversible.</span>
            </div>
            {signing && <p className="font-label text-label-md">{signing}</p>}
            {signError && <p className="font-label text-label-md text-warning">{signError}</p>}
            <div className="flex gap-gutter-md">
              <button className={primaryBtnCls} disabled={!!signing} onClick={approveInWallet}>Approve in Phantom</button>
              <button className={ghostBtnCls} disabled={!!signing} onClick={() => setShowConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
