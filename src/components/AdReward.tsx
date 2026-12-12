"use client";
import { useState } from "react";
import { Card, Badge } from "./ui";
/**
 * Rewarded-ad placement. Real SDKs (Monetag/AdsGram) load only when their
 * public ids are configured; the reward itself is credited exclusively by
 * the provider's verified server postback — never by this component.
 */
export default function AdReward() {
  const [msg, setMsg] = useState("");
  const monetag = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  const adsgram = process.env.NEXT_PUBLIC_ADSGRAM_BLOCK_ID;
  const configured = Boolean(monetag || adsgram);
  return <Card>
    <div className="flex items-center justify-between"><h3 className="font-bold">Rewarded ads</h3><Badge>{configured ? "Provider configured" : "Not live yet"}</Badge></div>
    <p className="mt-1 text-sm text-white/70">{configured
      ? "Watch a rewarded ad; points are credited after the ad provider verifies completion on our server (cooldown + daily cap apply)."
      : "No ad provider is connected yet, so no ad rewards are simulated. Once Monetag/AdsGram is configured, verified completions will credit points here."}</p>
    <button disabled={!configured} onClick={() => setMsg("Ad SDK trigger point: load provider SDK here; credit arrives via /api/ads/postback/[provider].")}
      className="grad-btn mt-3 rounded-xl px-4 py-2 font-semibold disabled:opacity-40">Watch rewarded ad</button>
    {msg && <p className="mt-2 text-xs text-white/60">{msg}</p>}
  </Card>;
}
