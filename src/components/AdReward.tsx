"use client";
import { useState } from "react";
import Link from "next/link";
import { Card, Badge } from "./ui";
/**
 * Rewarded-ad placement. Real SDKs (Monetag/AdsGram) load only when their
 * public ids are configured; the reward itself is credited exclusively by
 * the provider's verified server postback — never by this component.
 */

declare global {
  interface Window {
    Adsgram?: { init: (opts: { blockId: string }) => { show: () => Promise<unknown> } };
    [key: string]: unknown;
  }
}

function loadScript(src: string, attrs: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) { resolve(); return; }
    const el = document.createElement("script");
    el.src = src; el.async = true;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.onload = () => resolve();
    el.onerror = () => reject(new Error("Ad provider SDK failed to load"));
    document.head.appendChild(el);
  });
}

/**
 * Launch a provider's rewarded ad. Resolves when the SDK reports the ad
 * finished; points still credit only via the verified server postback
 * (/api/ads/postback/[provider]). Throws with an honest message when the
 * provider is not configured or no ad is available — never simulates.
 */
export async function launchRewardedAd(providerId: string): Promise<void> {
  if (providerId === "adsgram") {
    const blockId = process.env.NEXT_PUBLIC_ADSGRAM_BLOCK_ID;
    if (!blockId) throw new Error("AdsGram is not configured yet.");
    await loadScript("https://sad.adsgram.ai/js/sad.min.js");
    if (!window.Adsgram) throw new Error("AdsGram SDK unavailable right now.");
    await window.Adsgram.init({ blockId }).show();
    return;
  }
  if (providerId === "monetag") {
    const zoneId = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
    if (!zoneId) throw new Error("Monetag is not configured yet.");
    // SDK tag is preloaded in <head> by the root layout when configured;
    // loadScript is a no-op fallback if it is missing.
    await loadScript("//libtl.com/sdk.js", { "data-zone": zoneId, "data-sdk": `show_${zoneId}` });
    const show = window[`show_${zoneId}`];
    if (typeof show !== "function") throw new Error("Monetag SDK unavailable right now.");
    const showAd = show as (opts?: unknown) => Promise<{ reward_event_type?: string } | undefined>;
    // Unique ymid per ad show, encoding our user id for the server postback
    // (`<userUuid>.<eventUuid>` — see src/lib/ads/monetag.ts).
    const me = await fetch("/api/me").then((r) => r.json()).catch(() => null);
    const userId = me?.user?.id;
    if (!userId) throw new Error("Please open AIME inside Telegram and sign in before watching ads.");
    const ymid = `${userId}.${crypto.randomUUID()}`;
    const requestVar = "rewarded_ad_center";
    // Preload, then show with the SAME ymid (Monetag docs recommendation).
    await showAd({ type: "preload", ymid, requestVar }).catch(() => undefined);
    const result = await showAd({ ymid, requestVar });
    if (result?.reward_event_type === "non_valued")
      throw new Error("Ad finished but was not counted as valued by Monetag, so no points were credited.");
    return;
  }
  throw new Error("This ad provider has no in-app SDK configured yet.");
}

export default function AdReward() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const monetag = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  const adsgram = process.env.NEXT_PUBLIC_ADSGRAM_BLOCK_ID;
  const configured = Boolean(monetag || adsgram);
  return <Card>
    <div className="flex items-center justify-between"><h3 className="font-bold">Rewarded ads</h3><Badge>{configured ? "Provider configured" : "Not live yet"}</Badge></div>
    <p className="mt-1 text-sm text-white/70">{configured
      ? "Watch a rewarded ad; points are credited after the ad provider verifies completion on our server (cooldown + daily cap apply)."
      : "No ad provider is connected yet, so no ad rewards are simulated. Once Monetag/AdsGram is configured, verified completions will credit points here."}</p>
    <div className="mt-3 flex gap-2">
      <button disabled={!configured || busy} onClick={async () => {
        setBusy(true); setMsg("");
        try {
          await launchRewardedAd(adsgram ? "adsgram" : "monetag");
          setMsg("Ad finished — points credit after the provider verifies completion on our server.");
        } catch (e) { setMsg(e instanceof Error ? e.message : "No ad available right now."); }
        setBusy(false);
      }} className="grad-btn rounded-xl px-4 py-2 font-semibold disabled:opacity-40">{busy ? "Loading ad…" : "Watch rewarded ad"}</button>
      <Link href="/app/earn/ads" className="glass rounded-xl px-4 py-2 font-semibold">Ad Center</Link>
    </div>
    {msg && <p className="mt-2 text-xs text-white/60">{msg}</p>}
  </Card>;
}
