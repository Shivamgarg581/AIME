"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Minimal authenticated rewarded-ad diagnostic.
 * Uses the OFFICIAL Monetag SDK integration directly — no AIME ad wrappers,
 * no preload:  show_<zone>({ ymid, requestVar })
 * (docs.monetag.com/docs/ad-integration/rewarded-interstitial/).
 * The SDK <script> tag itself is loaded once in the root layout <head>
 * (//libtl.com/sdk.js data-zone data-sdk), exactly as Monetag prescribes;
 * including a second tag is listed as a common mistake in their docs.
 * Points still credit ONLY via the verified server postback — this page
 * just shows the raw SDK response and the exact server reward status.
 */
export default function AdDiagnostic() {
  const zoneId = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID ?? "";
  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ymid, setYmid] = useState("");
  const [sdkReady, setSdkReady] = useState(false);
  const [output, setOutput] = useState<string>("");

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then((j) => setUserId(j?.user?.id ?? null)).catch(() => setUserId(null)).finally(() => setAuthChecked(true));
    const t = setInterval(() => {
      const fn = (window as unknown as Record<string, unknown>)[`show_${zoneId}`];
      if (typeof fn === "function") { setSdkReady(true); clearInterval(t); }
    }, 200);
    const stop = setTimeout(() => clearInterval(t), 20000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [zoneId]);

  const run = async () => {
    if (!userId || busy) return;
    setBusy(true); setOutput("");
    const id = `${userId}.${crypto.randomUUID()}`;
    setYmid(id);
    try { sessionStorage.setItem("aime:pending-ad-ymid", id); window.dispatchEvent(new CustomEvent("aime:pending-ad")); } catch {}
    const started = new Date().toISOString();
    try {
      // Official call, nothing else.
      const showAd = (window as unknown as Record<string, (opts: unknown) => Promise<unknown>>)[`show_${zoneId}`];
      if (typeof showAd !== "function") throw new Error(`window.show_${zoneId} is not a function (SDK not loaded)`);
      const result = await showAd({ ymid: id, requestVar: "diagnostic" });
      let server = "";
      for (let i = 0; i < 6; i++) {
        const r = await fetch(`/api/ads/status?ymid=${encodeURIComponent(id)}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
        server = JSON.stringify(r, null, 2);
        if (r?.reward?.status === "verified" || r?.reward?.status === "no_credit") break;
        await new Promise((res) => setTimeout(res, 5000));
      }
      setOutput([
        `started: ${started}`,
        `zone: ${zoneId}`,
        `ymid: ${id}`,
        `sdk result typeof: ${typeof result}`,
        `sdk result JSON: ${JSON.stringify(result ?? null, null, 2)}`,
        `server status: ${server}`,
      ].join("\n"));
    } catch (e) {
      setOutput([
        `started: ${started}`,
        `zone: ${zoneId}`,
        `ymid: ${id}`,
        `sdk REJECTED: ${e instanceof Error ? e.message : String(e)}`,
      ].join("\n"));
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <header className="flex items-center gap-gutter-md">
        <Link href="/app/earn/ads" aria-label="Back to Ad Center" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <h1 className="font-title text-title-md">Rewarded Ad Diagnostic</h1>
      </header>
      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm text-sm">
        <p>Official SDK call only: <code>show_{zoneId || "ZONE"}({"{"} ymid, requestVar {"}"})</code> — no preload, no wrapper, automatic in-app ads disabled.</p>
        <p>Zone: {zoneId || "not configured"} · SDK loaded: {sdkReady ? "yes" : "waiting…"} · Signed in: {!authChecked ? "checking…" : userId ? "yes" : "no — open inside Telegram"}</p>
        {ymid && <p className="break-all">ymid: {ymid}</p>}
        <button type="button" disabled={!userId || !sdkReady || busy} onClick={run}
          className={`w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${(!userId || !sdkReady || busy) ? "opacity-40" : ""}`}>
          {busy ? "Ad running / checking server…" : "Run one diagnostic rewarded ad"}
        </button>
        {output && <pre className="whitespace-pre-wrap break-all text-xs bg-dark-surface-container-low border border-dark-outline-variant rounded-xl p-gutter-md">{output}</pre>}
        <p className="text-dark-on-surface-variant">Points credit only if Monetag sends a verified valued postback. Screenshot this result for support if it stays unconfirmed.</p>
      </section>
    </div>
  );
}
