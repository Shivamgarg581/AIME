"use client";
import { useEffect, useRef, useState } from "react";
import { MONETAG_INAPP_SETTINGS, buildYmid, canShowAdPlacement, recordAdPlacement, emptyAdPlacementState, isAdFreePath, type AdPlacementId, type AdPlacementState } from "@/lib/ads/monetag";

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

const PLACEMENT_KEY = "aime:ad-placements-v1";
function loadPlacementState(): AdPlacementState {
  const day = new Date().toISOString().slice(0, 10);
  try { const s = JSON.parse(localStorage.getItem(PLACEMENT_KEY) ?? "null"); if (s?.day === day) return s; } catch { /* fresh */ }
  return emptyAdPlacementState(day);
}
function sessionCount(id: AdPlacementId): number {
  try { return Number(sessionStorage.getItem(`aime:ad-session:${id}`) || 0); } catch { return 0; }
}
function bumpSession(id: AdPlacementId) {
  try { sessionStorage.setItem(`aime:ad-session:${id}`, String(sessionCount(id) + 1)); } catch { /* ignore */ }
}
/** Capped in-app interstitial for start / navigation / game-complete. */
export async function showInAppPlacement(id: AdPlacementId): Promise<boolean> {
  if (adShowing || isAdFreePath(window.location.pathname)) return false;
  const state = loadPlacementState();
  if (!canShowAdPlacement(id, state, Date.now(), sessionCount(id))) return false;
  adShowing = true;
  try {
    const show = await monetagShow();
    // Record on attempt so no-fill cannot cause repeated popups.
    try { localStorage.setItem(PLACEMENT_KEY, JSON.stringify(recordAdPlacement(id, state, Date.now()))); } catch { /* ignore */ }
    bumpSession(id);
    await show({ type: "inApp", inAppSettings: { ...MONETAG_INAPP_SETTINGS } });
    return true;
  } catch { return false; } finally { adShowing = false; }
}
/** End-of-game interstitial (delayed by caller so results show first). */
export function showGameCompleteAd() { void showInAppPlacement("game_complete"); }

/**
 * App-start + mid-navigation interstitials. Start: once per session
 * after 6s. Navigation: every 4th eligible route change, capped.
 */
export function MonetagPlacements({ pathname }: { pathname: string }) {
  const navCount = useRef(0);
  const firstPath = useRef(pathname);
  useEffect(() => {
    const t = setTimeout(() => { void showInAppPlacement("app_start"); }, 6000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    if (isAdFreePath(pathname)) return;
    navCount.current += 1;
    if (navCount.current % 4 !== 0) return;
    const t = setTimeout(() => { void showInAppPlacement("navigation"); }, 1500);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}
/** Back-compat alias. */
export function MonetagInApp() { return <MonetagPlacements pathname={typeof window !== "undefined" ? window.location.pathname : "/app"} />; }

/**
 * Banner-like sponsored slot (Monetag has no banner format): a
 * designer-style card; tapping voluntarily opens rewarded/popup.
 * Capped per day/session; hides when capped.
 */
export function AdBanner({ slot }: { slot: "home" | "earn" | "play" | "profile" }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(!canShowAdPlacement("banner", loadPlacementState(), Date.now(), sessionCount("banner"))); }, []);
  if (hidden) return null;
  async function open() {
    if (busy) return;
    const state = loadPlacementState();
    if (!canShowAdPlacement("banner", state, Date.now(), sessionCount("banner"))) { setHidden(true); return; }
    setBusy(true); setMsg("");
    try {
      await launchRewardedWithFallback("watch_earn");
      try { localStorage.setItem(PLACEMENT_KEY, JSON.stringify(recordAdPlacement("banner", state, Date.now()))); } catch { /* ignore */ }
      bumpSession("banner");
      setMsg("Ad finished — points post after Monetag verification.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "No ad available right now."); }
    finally { setBusy(false); }
  }
  return (
    <section aria-label={`Sponsored ad ${slot}`} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex items-center gap-gutter-md">
      <span className="material-symbols-outlined text-brand-lime text-[24px]" aria-hidden="true">campaign</span>
      <div className="flex-1 flex flex-col gap-0.5">
        <span className="font-label text-label-sm text-dark-on-surface-variant">SPONSORED · MONETAG</span>
        <span className="font-title text-title-md">Watch a short ad</span>
        <span className="font-body text-body-md text-dark-on-surface-variant">{msg || "Voluntary · +15 PTS after verification"}</span>
      </div>
      <button type="button" onClick={open} disabled={busy}
        className="shrink-0 px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container disabled:opacity-50">
        <span className="font-label text-label-md">{busy ? "Loading…" : "Watch"}</span>
      </button>
    </section>
  );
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
