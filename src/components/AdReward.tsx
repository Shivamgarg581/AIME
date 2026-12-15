"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { interstitialAllowed } from "@/lib/ads/adsgram";
import { MONETAG_INAPP_SETTINGS, buildYmid } from "@/lib/ads/monetag";

/**
 * Centralized AIME AdEngine — AdsGram primary (official SDK:
 * https://docs.adsgram.ai/publisher/llms), Monetag second (zone
 * 12495556, //libtl.com/sdk.js) tried when AdsGram has no fill.
 * Points credit ONLY from verified server callbacks (AdsGram Reward
 * URL / Monetag valued postback) matched to a pending intent; client
 * callbacks never credit. Graceful unavailable state when unconfigured.
 */
declare global {
  interface Window {
    Adsgram?: { init: (o: { blockId: string; debug?: boolean }) => { show: () => Promise<unknown>; destroy?: () => void } };
    show_12495556?: (arg?: unknown) => Promise<unknown>;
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


async function createIntent(placementKey: string, provider: "adsgram" | "monetag", format = "reward") {
  const r = await fetch("/api/ads/intent", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ placementKey, format, provider }),
  }).then((x) => x.json()).catch(() => null);
  if (!r?.ok || !r.intentId) throw new Error(r?.message ?? "Ads are unavailable right now.");
  return r as { intentId: string; userId: string };
}
function trackIntent(intentId: string) {
  try {
    sessionStorage.setItem("aime:pending-ad-intent", intentId);
    window.dispatchEvent(new CustomEvent("aime:pending-ad"));
  } catch { /* tracker rescan covers it */ }
}
async function monetagShow(): Promise<NonNullable<Window["show_12495556"]>> {
  for (let i = 0; i < 50 && !window.show_12495556; i++)
    await new Promise((res) => setTimeout(res, 200));
  if (!window.show_12495556) throw new Error("Monetag SDK unavailable right now.");
  return window.show_12495556;
}

/** Monetag rewarded interstitial: intent first, ymid=<userUuid>.<intentId>. */
export async function launchMonetagRewarded(placementKey = "watch_earn"): Promise<RewardAttempt> {
  if (adShowing) throw new Error("An ad is already showing.");
  const intent = await createIntent(placementKey, "monetag");
  adShowing = true;
  try {
    const show = await monetagShow();
    await show({ ymid: buildYmid(intent.userId, intent.intentId), requestVar: placementKey });
  } finally { adShowing = false; }
  trackIntent(intent.intentId);
  return { intentId: intent.intentId };
}

/** Monetag rewarded popup: show_12495556('pop'); credit only via postback. */
export async function launchMonetagPopup(placementKey = "watch_earn"): Promise<RewardAttempt> {
  if (adShowing) throw new Error("An ad is already showing.");
  const intent = await createIntent(placementKey, "monetag");
  adShowing = true;
  try {
    const show = await monetagShow();
    await show("pop");
  } finally { adShowing = false; }
  trackIntent(intent.intentId);
  return { intentId: intent.intentId };
}

/**
 * Watch & Earn flow: AdsGram first; on no-fill/error fall back to
 * Monetag rewarded interstitial, then Monetag rewarded popup.
 */
export async function launchRewardedWithFallback(placementKey = "watch_earn"): Promise<RewardAttempt & { provider: string }> {
  try {
    return { ...(await launchAdsgramRewarded(placementKey)), provider: "AdsGram" };
  } catch (adsgramError) {
    // Intent/cap/cooldown errors are not no-fill; only fall back when the
    // ad itself could not be shown.
    const msg = adsgramError instanceof Error ? adsgramError.message : "";
    if (/limit|cooldown|wait|finish the current|already showing/i.test(msg)) throw adsgramError;
    try {
      return { ...(await launchMonetagRewarded(placementKey)), provider: "Monetag" };
    } catch {
      return { ...(await launchMonetagPopup(placementKey)), provider: "Monetag" };
    }
  }
}

/** Monetag in-app interstitial with the owner's exact settings. */
export function MonetagInApp() {
  useEffect(() => {
    let cancelled = false;
    monetagShow()
      .then((show) => { if (!cancelled) return show({ type: "inApp", inAppSettings: { ...MONETAG_INAPP_SETTINGS } }); })
      .catch(() => { /* no fill / SDK blocked: continue normally */ });
    return () => { cancelled = true; };
  }, []);
  return null;
}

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
