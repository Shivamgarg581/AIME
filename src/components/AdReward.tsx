"use client";
import { useEffect } from "react";
import { MONETAG_INAPP_SETTINGS, buildYmid } from "@/lib/ads/monetag";

/**
 * Centralized AIME AdEngine — Monetag is the sole ad provider
 * (zone 12477738, //libtl.com/sdk.js): rewarded interstitial
 * show_12477738({ ymid, requestVar }), rewarded popup
 * show_12477738({type:'pop',ymid,requestVar}), in-app interstitial with exact settings.
 * Points credit ONLY from the verified Monetag server postback
 * (valued event) matched to a pending intent; client callbacks
 * never credit. Graceful unavailable state when unconfigured.
 */
declare global {
  interface Window {
    show_12477738?: (arg?: unknown) => Promise<unknown>;
  }
}
let adShowing = false; // never two ads at once
export interface RewardAttempt { intentId: string }

async function createIntent(placementKey: string) {
  const r = await fetch("/api/ads/intent", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ placementKey, format: "reward", provider: "monetag" }),
  }).then((x) => x.json()).catch(() => null);
  if (!r?.ok || !r.intentId) throw new Error(r?.message ?? "Ads are unavailable right now.");
  return r as { intentId: string; userId: string };
}
function logClientResult(intentId: string, result: string) {
  fetch("/api/ads/client-diagnostic", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ intentId, result: String(result).slice(0, 120) }) }).catch(() => {});
}
function trackIntent(intentId: string) {
  try {
    sessionStorage.setItem("aime:pending-ad-intent", intentId);
    window.dispatchEvent(new CustomEvent("aime:pending-ad"));
  } catch { /* tracker rescan covers it */ }
}
async function monetagShow(): Promise<NonNullable<Window["show_12477738"]>> {
  for (let i = 0; i < 50 && !window.show_12477738; i++)
    await new Promise((res) => setTimeout(res, 200));
  if (!window.show_12477738) throw new Error("Monetag SDK unavailable right now.");
  return window.show_12477738;
}

/** Monetag rewarded interstitial: intent first, ymid=<userUuid>.<intentId>. */
export async function launchMonetagRewarded(placementKey = "watch_earn"): Promise<RewardAttempt> {
  if (adShowing) throw new Error("An ad is already showing.");
  const intent = await createIntent(placementKey);
  trackIntent(intent.intentId); // poll even if app closes during ad
  adShowing = true;
  try {
    const show = await monetagShow();
    const result: any = await show({ ymid: buildYmid(intent.userId, intent.intentId), requestVar: placementKey });
    logClientResult(intent.intentId, result?.reward_event_type ?? "resolved_no_type");
  } catch (e) { logClientResult(intent.intentId, `rejected:${e instanceof Error ? e.message : "error"}`); throw e; }
  finally { adShowing = false; }
  return { intentId: intent.intentId };
}

/** Monetag rewarded popup: show_12477738({type:'pop',ymid,requestVar}); credit only via postback. */
export async function launchMonetagPopup(placementKey = "watch_earn"): Promise<RewardAttempt> {
  if (adShowing) throw new Error("An ad is already showing.");
  const intent = await createIntent(placementKey);
  trackIntent(intent.intentId);
  adShowing = true;
  try {
    const show = await monetagShow();
    // Docs: popup is {type:'pop',ymid,requestVar} — a bare 'pop' string
    // sends no ymid, so its postback can never match an intent.
    const result: any = await show({ type: "pop", ymid: buildYmid(intent.userId, intent.intentId), requestVar: placementKey });
    logClientResult(intent.intentId, result?.reward_event_type ?? "resolved_no_type");
  } catch (e) { logClientResult(intent.intentId, `rejected:${e instanceof Error ? e.message : "error"}`); throw e; }
  finally { adShowing = false; }
  return { intentId: intent.intentId };
}

/**
 * Watch & Earn flow: Monetag rewarded interstitial first; on
 * no-fill/error fall back to the Monetag rewarded popup.
 * Intent/cap/cooldown errors are not no-fill and are rethrown.
 */
export async function launchRewardedWithFallback(placementKey = "watch_earn"): Promise<RewardAttempt & { provider: string }> {
  try {
    return { ...(await launchMonetagRewarded(placementKey)), provider: "Monetag" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/limit|cooldown|wait|finish the current|already showing/i.test(msg)) throw e;
    return { ...(await launchMonetagPopup(placementKey)), provider: "Monetag" };
  }
}

/** Monetag in-app interstitial with the owner's exact settings. */
export function MonetagInApp() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/app/earn/ads")) return; // never compete with rewarded flow
    let cancelled = false;
    monetagShow()
      .then((show) => { if (!cancelled) return show({ type: "inApp", inAppSettings: { ...MONETAG_INAPP_SETTINGS } }); })
      .catch(() => { /* no fill / SDK blocked: continue normally */ });
    return () => { cancelled = true; };
  }, []);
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
