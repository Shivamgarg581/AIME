"use client";
/**
 * Solana Wallet & Claim Center — designer layout from
 * aime_wallet_claim_center.html wired to the real wallet APIs:
 * GET/POST /api/wallet (save public address, get ownership challenge)
 * and POST /api/wallet/verify (ed25519 signature check, mainnet).
 * Claim stays honestly locked: no snapshot/allocation yet; the mainnet
 * token exists but has no liquidity. AIME never asks for a seed phrase or private key.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { postJson, useApi } from "@/components/ui";
import { DesignerNotice, DesignerSubHeader } from "@/components/designer";

const short = (a?: string | null) => (a ? `${a.slice(0, 4)}...${a.slice(-4)}` : "Not connected");

export default function WalletClaimCenter() {
  const walletApi = useApi<any>("/api/wallet");
  const airdrop = useApi<any>("/api/airdrop");
  const [address, setAddress] = useState("");
  const [challenge, setChallenge] = useState("");
  const [signature, setSignature] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const addressRef = useRef<HTMLInputElement | null>(null);
  const wallet = walletApi.data?.wallet;
  const claim = airdrop.data?.claim;

  async function save() {
    setBusy(true); setMsg("");
    const { json } = await postJson("/api/wallet", { address: address.trim() });
    setBusy(false);
    if (json.ok) {
      setChallenge(json.challenge ?? "");
      setMsg("Challenge ready — sign this exact message in your wallet, then paste the signature below.");
      walletApi.reload();
    } else setMsg(json.message ?? "Invalid address");
  }
  async function verify() {
    setBusy(true); setMsg("");
    const { json } = await postJson("/api/wallet/verify", {
      address: (address.trim() || wallet?.address) as string, signatureBase64: signature.trim(),
    });
    setBusy(false);
    if (json.ok) { setMsg("Ownership verified on Solana Mainnet. $AIME has no liquidity or market price yet; claiming is not open."); walletApi.reload(); airdrop.reload(); }
    else setMsg(json.message ?? "Signature does not prove ownership");
  }
  function switchWallet() {
    setAddress(""); setChallenge(""); setSignature(""); setMsg("");
    addressRef.current?.focus();
    addressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <DesignerSubHeader backHref="/app/airdrop" backLabel="Back to Airdrop" title="Solana Wallet & Claim"
        right={<span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning"><span className="font-label text-label-sm">Preview</span></span>} />

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-dark-primary">SOLANA TESTNET PREVIEW</span>
          <span className="font-mono text-mono-sm text-dark-on-surface-variant">{short(wallet?.address)}</span>
        </div>
        <div>
          <span className="font-label text-label-md text-dark-on-surface-variant block">Future $AIME Token Balance</span>
          <span className="font-headline text-display-lg-mobile tabular-nums">0.00 $AIME</span>
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          AIME never requests your private key or recovery phrase. On-chain claims unlock after Season 1 snapshot.
        </p>
        {wallet?.address && (
          <p className="font-mono text-mono-sm text-dark-on-surface-variant break-all">
            {wallet.address} · {wallet.ownership_verified ? "Ownership verified" : "Ownership not verified yet"}
          </p>
        )}
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button type="button" disabled title="Claims unlock after the Season 1 snapshot"
            className="py-gutter-sm rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface-variant">
            <span className="font-label text-label-md">Claim Locked</span>
          </button>
          <button type="button" onClick={switchWallet} className="py-gutter-sm rounded-full bg-dark-primary text-dark-on-primary">
            <span className="font-label text-label-md">Switch Wallet</span>
          </button>
        </div>
        {claim && (
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Allocation status: {claim.claim_status} · {Number(claim.points_at_snapshot ?? 0).toLocaleString()} points at snapshot.
            On-chain claiming opens only when the claim portal launches.
          </p>
        )}
      </section>

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg">{wallet ? "Update Wallet" : "Connect Wallet"}</h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Save a public Solana address and prove ownership by signing a message. Never enter a seed phrase or private key. $AIME exists on Mainnet but has no liquidity yet; claiming is not open.
        </p>
        {walletApi.error && <DesignerNotice message={walletApi.error} />}
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor="wallet-address" className="font-label text-label-md">Solana address</label>
          <input id="wallet-address" ref={addressRef} value={address} onChange={(e) => setAddress(e.target.value)}
            placeholder="Solana address" autoComplete="off"
            className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface font-mono text-mono-sm" />
        </div>
        <button type="button" onClick={save} disabled={busy || address.trim().length < 32}
          className="w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container disabled:opacity-60">
          <span className="font-label text-label-lg">Save &amp; Get Challenge</span>
        </button>
        {challenge && (
          <>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <p className="font-label text-label-md">Sign this exact message:</p>
              <p className="font-mono text-mono-sm break-all mt-1">{challenge}</p>
              <button type="button" onClick={() => navigator.clipboard?.writeText(challenge)}
                className="mt-2 px-gutter-lg py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant">
                <span className="font-label text-label-md">Copy Challenge</span>
              </button>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="wallet-signature" className="font-label text-label-md">Signature (base64)</label>
              <input id="wallet-signature" value={signature} onChange={(e) => setSignature(e.target.value)}
                placeholder="Paste signature from Phantom / Solflare" autoComplete="off"
                className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface font-mono text-mono-sm" />
            </div>
            <button type="button" onClick={verify} disabled={busy || signature.trim().length < 40}
              className="w-full py-gutter-md rounded-full bg-dark-primary text-dark-on-primary disabled:opacity-60">
              <span className="font-label text-label-lg">Verify Ownership</span>
            </button>
          </>
        )}
        {msg && <p className="font-label text-label-md text-dark-on-surface-variant break-all">{msg}</p>}
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg">Reward Marketplace</h2>
          <span className="font-label text-label-sm text-dark-on-surface-variant">Coming Soon</span>
        </div>
        <div className="grid grid-cols-2 gap-gutter-md">
          <Link href="/app/marketplace" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <span className="material-symbols-outlined text-dark-primary text-[22px]">card_giftcard</span>
            <h3 className="font-title text-title-md">Partner Vouchers</h3>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Pending partner confirmation</span>
          </Link>
          <Link href="/app/marketplace" className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <span className="material-symbols-outlined text-brand-gold text-[22px]">workspace_premium</span>
            <h3 className="font-title text-title-md">Digital Perks</h3>
            <span className="font-label text-label-sm text-dark-on-surface-variant">Unlocks Season 2</span>
          </Link>
        </div>
      </section>

      <section className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
        <span className="material-symbols-outlined text-dark-on-surface-variant text-[28px]">receipt_long</span>
        <h3 className="font-title text-title-md">No On-Chain Transactions Yet</h3>
        <p className="font-body text-body-md text-dark-on-surface-variant">Your $AIME claim history will appear here once Season 1 distribution begins.</p>
      </section>
    </div>
  );
}
