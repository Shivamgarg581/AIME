"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { interstitialAllowed } from "@/lib/ads/adsgram";

/**
 * Centralized AIME AdEngine — AdsGram only (official SDK:
 * https://docs.adsgram.ai/publisher/llms). Reward/Interstitial via
 * window.Adsgram.init({blockId}).show(); Task via <adsgram-task>.
 * Points credit ONLY from the verified server Reward-URL callback
 * matched to a pending intent; client callbacks never credit.
 * Graceful unavailable state when block IDs are not configured.
 */
declare global {
  interface Window {
    Adsgram?: { init: (o: { blockId: string; debug?: boolean }) => { show: () => Promise<unknown>; destroy?: () => void } };
  }
}
const REWARD_BLOCK = process.env.NEXT_PUBLIC_ADSGRAM_REWARD_BLOCK_ID ?? "65492";
const INT_BLOCK = process.env.NEXT_PUBLIC_ADSGRAM_INTERSTITIAL_BLOCK_ID ?? "int-65493";
export const TASK_BLOCK = process.env.NEXT_PUBLIC_ADSGRAM_TASK_BLOCK_ID ?? "task-65494";
export const adsgramConfigured = Boolean(REWARD_BLOCK);

let sdkPromise: Promise<void> | null = null;
function loadSdk(): Promise<void> {
  if (window.Adsgram) return Promise.resolve();
  sdkPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://sad.adsgram.ai/js/sad.min.js";
    s.onload = () => resolve();
    s.onerror = () => { sdkPromise = null; reject(new Error("AdsGram SDK unavailable right now.")); };
    document.head.appendChild(s);
  });
  return sdkPromise;
}

const controllers = new Map<string, { show: () => Promise<unknown> }>();
async function controller(blockId: string) {
  await loadSdk();
  if (!window.Adsgram) throw new Error("AdsGram SDK unavailable right now.");
  let c = controllers.get(blockId);
  if (!c) { c = window.Adsgram.init({ blockId }); controllers.set(blockId, c); }
  return c;
}

let adShowing = false; // never two ads at once

export interface RewardAttempt { intentId: string }

/** Create pending intent, show rewarded ad, return intent for polling. */
export async function launchAdsgramRewarded(placementKey = "watch_earn"): Promise<RewardAttempt> {
  if (!REWARD_BLOCK) throw new Error("AdsGram is not configured yet.");
  if (adShowing) throw new Error("An ad is already showing.");
  const r = await fetch("/api/ads/intent", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ placementKey, format: "reward" }),
  }).then((x) => x.json()).catch(() => null);
  if (!r?.ok || !r.intentId) throw new Error(r?.message ?? "Ads are unavailable right now.");
  adShowing = true;
  try {
    await (await controller(REWARD_BLOCK)).show();
  } finally { adShowing = false; }
  try {
    sessionStorage.setItem("aime:pending-ad-intent", r.intentId);
    window.dispatchEvent(new CustomEvent("aime:pending-ad"));
  } catch { /* tracker rescan covers it */ }
  return { intentId: r.intentId };
}

/** Task format: intent first, then <adsgram-task> reward event -> poll. */
export async function createTaskIntent(): Promise<string> {
  const r = await fetch("/api/ads/intent", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ placementKey: "sponsored_task", format: "task" }),
  }).then((x) => x.json()).catch(() => null);
  if (!r?.ok || !r.intentId) throw new Error(r?.message ?? "Sponsored task unavailable right now.");
  try {
    sessionStorage.setItem("aime:pending-ad-intent", r.intentId);
    window.dispatchEvent(new CustomEvent("aime:pending-ad"));
  } catch { /* ignore */ }
  return r.intentId;
}

export function AdsgramTask({ onReward }: { onReward?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!TASK_BLOCK || !ref.current) return;
    loadSdk().catch(() => {});
    // Intent must exist BEFORE completion so the Reward-URL callback
    // (which may arrive with the client reward event) can match it.
    createTaskIntent().catch(() => {});
    const el = document.createElement("adsgram-task");
    el.setAttribute("data-block-id", TASK_BLOCK);
    const reward = () => { onReward?.(); };
    el.addEventListener("reward", reward);
    ref.current.replaceChildren(el);
    return () => { el.removeEventListener("reward", reward); };
  }, [onReward]);
  if (!TASK_BLOCK) return null;
  return <div ref={ref} />;
}

/** Interstitial at natural navigation breaks only, frequency-capped. */
export function AdsgramInterstitial() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (!INT_BLOCK) return;
    if (first.current) { first.current = false; return; }
    if (path.startsWith("/app/earn/ads") || path.includes("wallet") || path === "/app/onboarding") return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const raw = JSON.parse(localStorage.getItem("aime:adsgram-int") ?? "{}");
      const state = raw.day === today ? raw : { day: today, lastShownAt: null, shownToday: 0 };
      if (!interstitialAllowed(state, Date.now()) || adShowing) return;
      adShowing = true;
      controller(INT_BLOCK).then((c) => c.show()).then(() => {
        localStorage.setItem("aime:adsgram-int", JSON.stringify({ day: today, lastShownAt: Date.now(), shownToday: state.shownToday + 1 }));
      }).catch(() => { /* no fill: continue normally */ })
        .finally(() => { adShowing = false; });
    } catch { /* storage unavailable */ }
  }, [path]);
  return null;
}

/** Background tracker: poll pending intent across navigation/modal close. */
export function PendingAdRewardTracker() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let deadline = 0;
    const check = async () => {
      let intentId: string | null = null;
      try { intentId = sessionStorage.getItem("aime:pending-ad-intent"); } catch { /* ignore */ }
      if (!intentId) return;
      if (!timer) {
        deadline = Date.now() + 5 * 60 * 1000;
        timer = setInterval(check, 5000);
      }
      const r = await fetch(`/api/ads/status?intent=${encodeURIComponent(intentId)}`, { cache: "no-store" })
        .then((x) => x.json()).catch(() => null);
      if (r?.reward?.status === "verified" && r.reward.amount > 0) {
        try { sessionStorage.removeItem("aime:pending-ad-intent"); } catch { /* ignore */ }
        window.dispatchEvent(new CustomEvent("aime:checkin"));
        if (timer) { clearInterval(timer); timer = null; }
      } else if (Date.now() > deadline && timer) { clearInterval(timer); timer = null; }
    };
    const rescan = setInterval(check, 2000);
    window.addEventListener("aime:pending-ad", check);
    window.addEventListener("storage", check);
    check();
    return () => {
      clearInterval(rescan);
      if (timer) clearInterval(timer);
      window.removeEventListener("aime:pending-ad", check);
      window.removeEventListener("storage", check);
    };
  }, []);
  return null;
}
