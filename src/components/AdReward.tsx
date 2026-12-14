"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Badge } from "./ui";
import { INAPP_LAST_START_KEY, INAPP_SETTINGS, inAppStartDelayMs, isInAppSafePath } from "@/lib/ads/inapp";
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
    if (existing) {
      // A tag in the DOM is NOT proof the script finished loading (the root
      // layout preloads the Monetag SDK in <head>). Only resolve early if a
      // previous loadScript call already saw its load event; otherwise wait
      // for the real load/error event. Callers that cannot rely on the event
      // (tag may have loaded before listeners attached) must additionally
      // poll for the SDK global — see waitForShow below.
      if (existing.dataset.aimeLoaded === "1") { resolve(); return; }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Ad provider SDK failed to load")), { once: true });
      return;
    }
    const el = document.createElement("script");
    el.src = src; el.async = true;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.onload = () => { el.dataset.aimeLoaded = "1"; resolve(); };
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
  if (providerId === "monetag") { await launchMonetagRewarded("interstitial"); return; }
  throw new Error("This ad provider has no in-app SDK configured yet.");
}


type MonetagResult = { reward_event_type?: string; event_type?: string; variable2?: string; zone_id?: number|string; sub_zone_id?: number|string; request_var?: string } | undefined;
type MonetagShow = (opts?: unknown) => Promise<MonetagResult>;

/** Per Monetag frontend-callback docs, a resolved promise WITHOUT
 *  reward_event_type means the event was NOT backend-confirmed (resolves
 *  undefined on zones without reward postback / unconfirmed events) — it
 *  is not proof of failure or payment. Check the exact server event independently. */
export function monetagClientOutcome(result: MonetagResult): "valued" | "non_valued" | "unconfirmed" {
  if (result?.reward_event_type === "valued") return "valued";
  if (result?.reward_event_type === "non_valued") return "non_valued";
  return "unconfirmed";
}

/** Diagnostic logging for SDK load/show failures. Never log secrets, ymid
 *  (contains the user id), or callback URLs — zone id and format are public. */
function monetagDiag(level: "info" | "warn", message: string, meta?: Record<string, unknown>) {
  console[level](`[aime:monetag] ${message}`, meta ?? "");
}

const MONETAG_SDK_SRC = "//libtl.com/sdk.js";
const MONETAG_SDK_WAIT_MS = 15_000;
const MONETAG_SDK_POLL_MS = 100;

function getMonetagShowFn(zoneId: string): MonetagShow | null {
  const show = window[`show_${zoneId}`];
  return typeof show === "function" ? (show as MonetagShow) : null;
}

/**
 * Poll for window.show_<zone> until it appears or timeoutMs elapses.
 * This is the actual readiness signal: the SDK <script> tag is preloaded in
 * <head> by the root layout, so tag presence (or even its load event, which
 * may fire before listeners attach) does not mean the global exists yet —
 * resolving on tag presence was the "Monetag SDK unavailable" race.
 * Fails fast if the script element reports a load error.
 * getFn is injectable for tests.
 */
export async function waitForShow(
  zoneId: string,
  timeoutMs: number = MONETAG_SDK_WAIT_MS,
  pollMs: number = MONETAG_SDK_POLL_MS,
  getFn: (zoneId: string) => MonetagShow | null = getMonetagShowFn,
  scriptEl?: HTMLScriptElement | null,
): Promise<MonetagShow | null> {
  const startedAt = Date.now();
  let scriptFailed = false;
  const onError = () => { scriptFailed = true; };
  scriptEl?.addEventListener("error", onError, { once: true });
  try {
    for (;;) {
      const show = getFn(zoneId);
      if (show) {
        monetagDiag("info", "SDK ready", { zoneId, waitedMs: Date.now() - startedAt });
        return show;
      }
      if (scriptFailed) {
        monetagDiag("warn", "SDK script load error", { zoneId, waitedMs: Date.now() - startedAt });
        return null;
      }
      if (Date.now() - startedAt >= timeoutMs) {
        monetagDiag("warn", "SDK load timeout", { zoneId, waitedMs: Date.now() - startedAt });
        return null;
      }
      await new Promise((r) => setTimeout(r, pollMs));
    }
  } finally {
    scriptEl?.removeEventListener("error", onError);
  }
}

function appendMonetagScript(zoneId: string, cacheBust: boolean): HTMLScriptElement {
  const el = document.createElement("script");
  el.src = cacheBust ? `${MONETAG_SDK_SRC}?v=${Date.now()}` : MONETAG_SDK_SRC;
  el.async = true;
  el.setAttribute("data-zone", zoneId);
  el.setAttribute("data-sdk", `show_${zoneId}`);
  if (cacheBust) el.dataset.aimeMonetagRetry = "1";
  document.head.appendChild(el);
  return el;
}

async function monetagShow(): Promise<MonetagShow> {
  const zoneId = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  if (!zoneId) throw new Error("Monetag is not configured yet.");
  const ready = getMonetagShowFn(zoneId);
  if (ready) return ready;

  // SDK tag is preloaded in <head> by the root layout when configured; if it
  // is missing (or present but still loading), wait for the global itself.
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${MONETAG_SDK_SRC}"]`);
  monetagDiag("info", "waiting for SDK", { zoneId, scriptTagPresent: Boolean(existing) });
  const first = await waitForShow(zoneId, MONETAG_SDK_WAIT_MS, MONETAG_SDK_POLL_MS, getMonetagShowFn, existing ?? appendMonetagScript(zoneId, false));
  if (first) return first;

  // One retry with a cache-busted URL: covers a failed/blocked first fetch
  // (ad blocker, flaky network, stale cached error response).
  monetagDiag("warn", "retrying SDK load with cache-bust", { zoneId });
  const retry = await waitForShow(zoneId, MONETAG_SDK_WAIT_MS, MONETAG_SDK_POLL_MS, getMonetagShowFn, appendMonetagScript(zoneId, true));
  if (retry) return retry;

  throw new Error("Monetag SDK did not load (timeout) — check your connection or ad blocker, then try again.");
}

/** Distinguish "no ad to show" (no fill) from other show failures. */
export function monetagShowErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/failed to verify/i.test(message))
    return "Ad was shown but Monetag could not verify the view, so no points were credited. Try again later.";
  if (/no ad|no fill|not available|no ads/i.test(message))
    return "No ad available right now — Monetag had no ad to show. Try again in a few minutes.";
  return message ? `Ad could not be shown: ${message}` : "Ad could not be shown right now. Try again in a few minutes.";
}

/**
 * Monetag rewarded formats (official docs: rewarded-interstitial /
 * rewarded-popup). Both accept { ymid, requestVar } attribution and send
 * the same secret-token server postback; points credit ONLY from that
 * postback on valued events — never from this client promise.
 * Popup uses the object form { type: "pop", ymid, requestVar } (the
 * string shorthand show_<zone>("pop") cannot carry ymid).
 */
/** Fire-and-forget SDK outcome report (diagnostics only, never credits). */
async function reportMonetagClientOutcome(body: Record<string, unknown>): Promise<void> {
  try { await fetch("/api/ads/client-diagnostic", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { /* diagnostics only */ }
}

export async function launchMonetagRewarded(format: "interstitial" | "popup"): Promise<{ ymid: string; outcome: "valued" | "non_valued" | "unconfirmed" }> {
  const showAd = await monetagShow();
  const me = await fetch("/api/me").then((r) => r.json()).catch(() => null);
  const userId = me?.user?.id;
  if (!userId) throw new Error("Please open AIME inside Telegram and sign in before watching ads.");
  const ymid = `${userId}.${crypto.randomUUID()}`;
  const requestVar = format === "popup" ? "rewarded_popup" : "rewarded_ad_center";
  let result: MonetagResult;
  monetagDiag("info", "requesting ad", { format });
  try {
    if (format === "popup") {
      result = await showAd({ type: "pop", ymid, requestVar });
    } else {
      // Preload, then show with the SAME ymid (Monetag docs recommendation).
      await showAd({ type: "preload", ymid, requestVar }).catch((e) => {
        monetagDiag("warn", "preload failed, showing anyway", { format, error: e instanceof Error ? e.message : String(e) });
        return undefined;
      });
      // Exact official rewarded-interstitial call (docs: show_XXX({ ymid, requestVar })).
      // Do NOT pass type:"end" — that is not in the official example and may
      // route the SDK away from backend reward confirmation.
      result = await showAd({ ymid, requestVar });
    }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    monetagDiag("warn", "ad show promise rejected", { format, error });
    void reportMonetagClientOutcome({ outcome: "rejected", format, ymid, error });
    throw new Error(monetagShowErrorMessage(e));
  }
  const outcome = monetagClientOutcome(result);
  monetagDiag("info", "ad show promise resolved", { format, outcome, rewardEventType: result?.reward_event_type ?? "missing", eventType: result?.event_type ?? "missing", ymidEchoed: result?.variable2 === ymid });
  void reportMonetagClientOutcome({ outcome, format, ymid, rewardEventType: result?.reward_event_type, eventType: result?.event_type, ymidEchoed: result?.variable2 === ymid });
  return { ymid, outcome };
}

/**
 * Monetag In-App Interstitial (non-rewarded, revenue only, no points
 * promise): one automatic SDK session inside the Mini App shell — first ad
 * ~15s after the session starts, then every 15 minutes, max 8 per 2 hours
 * (see src/lib/ads/inapp.ts). No ymid is passed, so its impression
 * postbacks can never credit points.
 *
 * Session start is deferred until (a) Telegram sign-in has settled
 * (aime:auth / aime:auth-error, with a fallback so a missing auth event
 * never blocks ads forever) — the first ad must not block login; (b) the
 * user is not in active play (/app/play*, incl. Tap & Earn) or already on
 * the rewarded Ad Center; and (c) at least one interval has passed since
 * the previous session start, so reloading the app cannot farm a fresh
 * "first ad". Repeated inApp calls are ignored by the SDK, so the session
 * is started exactly once per page load; once running, its timing is the
 * SDK's (it cannot be paused mid-game — the 15-minute interval is the
 * guard there). No-op when the zone is not configured.
 */
let inAppStarted = false;
const INAPP_AUTH_FALLBACK_MS = 8_000;
const INAPP_ROUTE_POLL_MS = 5_000;

export function MonetagInAppInterstitial() {
  useEffect(() => {
    if (inAppStarted || !process.env.NEXT_PUBLIC_MONETAG_ZONE_ID || process.env.NEXT_PUBLIC_MONETAG_INAPP_ENABLED !== "true") return;
    // Temporarily DISABLED by default to isolate rewarded ads and eliminate
    // possible SDK interference between inApp session and rewarded shows.
    // Re-enable only explicitly: NEXT_PUBLIC_MONETAG_INAPP_ENABLED=true
    if (process.env.NEXT_PUBLIC_MONETAG_INAPP_ENABLED !== "true") return;
    if (inAppStarted || !process.env.NEXT_PUBLIC_MONETAG_ZONE_ID) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const startSession = () => {
      if (cancelled || inAppStarted) return;
      inAppStarted = true;
      try { sessionStorage.setItem(INAPP_LAST_START_KEY, String(Date.now())); } catch { /* storage unavailable */ }
      monetagDiag("info", "starting in-app interstitial session", { ...INAPP_SETTINGS });
      monetagShow()
        .then((showAd) => showAd({ type: "inApp", inAppSettings: { ...INAPP_SETTINGS } }))
        .catch((e) => {
          monetagDiag("warn", "in-app interstitial session failed", { error: e instanceof Error ? e.message : String(e) });
        });
    };

    // Wait until on a safe route and the reload gap has elapsed, then start.
    const schedule = () => {
      if (cancelled || inAppStarted) return;
      let lastStart: number | null = null;
      try {
        const raw = sessionStorage.getItem(INAPP_LAST_START_KEY);
        lastStart = raw === null ? null : Number(raw);
      } catch { /* storage unavailable */ }
      const gapDelay = inAppStartDelayMs(lastStart, Date.now());
      const safe = isInAppSafePath(window.location.pathname);
      if (safe && gapDelay === 0) { startSession(); return; }
      timer = setTimeout(schedule, safe ? Math.min(gapDelay, INAPP_ROUTE_POLL_MS) : INAPP_ROUTE_POLL_MS);
    };

    let authSettled = false;
    const onAuthSettled = () => {
      if (authSettled || cancelled) return;
      authSettled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("aime:auth", onAuthSettled);
      window.removeEventListener("aime:auth-error", onAuthSettled);
      schedule();
    };
    window.addEventListener("aime:auth", onAuthSettled);
    window.addEventListener("aime:auth-error", onAuthSettled);
    // Fallback: outside Telegram, or if auth already settled before this
    // mounted, no event will arrive — start anyway after a short delay.
    timer = setTimeout(onAuthSettled, INAPP_AUTH_FALLBACK_MS);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("aime:auth", onAuthSettled);
      window.removeEventListener("aime:auth-error", onAuthSettled);
    };
  }, []);
  return null;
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

/** Background tracker: if the user closes the reward modal or navigates
 *  away, keep checking the exact pending ymid and refresh the shell
 *  balance automatically when the verified postback credits. */
export function PendingAdRewardTracker() {
  useEffect(() => {
    let activeYmid: string | null = null;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let tries = 0;
    const stopPolling = () => { if (pollTimer) clearInterval(pollTimer); pollTimer = undefined; activeYmid = null; tries = 0; };
    const clearStored = (ymid: string) => { try { if (sessionStorage.getItem("aime:pending-ad-ymid") === ymid) sessionStorage.removeItem("aime:pending-ad-ymid"); } catch {} };
    const checkOnce = async (ymid: string) => {
      tries++;
      const r = await fetch(`/api/ads/status?ymid=${encodeURIComponent(ymid)}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (activeYmid !== ymid) return;
      if (r?.reward?.status === "verified" && r.reward.amount > 0) {
        clearStored(ymid); stopPolling();
        window.dispatchEvent(new CustomEvent("aime:checkin"));
      } else if (r?.reward?.status === "no_credit") { clearStored(ymid); stopPolling(); }
      else if (tries >= 60) stopPolling(); // keep stored ymid for next mount/session
    };
    const startFor = (ymid: string | null) => {
      if (!ymid || ymid === activeYmid) return;
      stopPolling(); activeYmid = ymid; tries = 0;
      void checkOnce(ymid);
      pollTimer = setInterval(() => { void checkOnce(ymid); }, 5000);
    };
    const scan = () => { try { startFor(sessionStorage.getItem("aime:pending-ad-ymid")); } catch {} };
    // Mount scan + same-tab custom event (storage event does not fire in the
    // tab that wrote) + cross-tab storage event + periodic rescan, so a
    // pending reward created AFTER mount is never missed.
    scan();
    const onPending = () => scan();
    const onStorage = (e: StorageEvent) => { if (e.key === "aime:pending-ad-ymid") scan(); };
    window.addEventListener("aime:pending-ad", onPending);
    window.addEventListener("storage", onStorage);
    const rescan = setInterval(scan, 2000);
    return () => { stopPolling(); clearInterval(rescan); window.removeEventListener("aime:pending-ad", onPending); window.removeEventListener("storage", onStorage); };
  }, []);
  return null;
}
