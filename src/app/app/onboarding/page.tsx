"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { postJson } from "@/components/ui";

/**
 * Designer splash/onboarding (aime_splash_onboarding.html) applied exactly:
 * 3 steps, step dots, Skip, language select, referral code, terms checkbox,
 * auth error box with Retry, welcome-bonus step, bottom CTA.
 * Wired to real state: Telegram auth via /api/me + /api/onboarding (language
 * persisted to profile + localStorage, referral attributed server-side,
 * welcome bonus credited once through the idempotent ledger RPC).
 */
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
  { value: "tr", label: "Türkçe" },
];

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [me, setMe] = useState<any>(null);
  const [authError, setAuthError] = useState("");
  const [lang, setLang] = useState("en");
  const [refCode, setRefCode] = useState("");
  const [terms, setTerms] = useState(true);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState("/designer/avatar-placeholder.png");
  const [welcomePoints, setWelcomePoints] = useState(250);
  const [welcomeAwarded, setWelcomeAwarded] = useState<number | null>(null);
  const [alreadyClaimed, setAlreadyClaimed] = useState(false);

  const load = useCallback(() => {
    fetch("/api/onboarding").then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setMe(j.user); setAuthError("");
        setWelcomePoints(Number(j.welcomeBonusPoints ?? 250));
        setAlreadyClaimed(Boolean(j.welcomeClaimed));
        if (j.welcomeAwarded != null) setWelcomeAwarded(Number(j.welcomeAwarded));
        if (j.user?.language && LANGUAGES.some((l) => l.value === j.user.language)) setLang(j.user.language);
      } else if (j.code === "unauthorized") {
        setAuthError((window as any).Telegram?.WebApp?.initData
          ? "Telegram session expired. Please retry authentication."
          : "Open AIME inside Telegram to verify your account, then retry.");
      } else setAuthError(j.message ?? "Could not load your account. Please retry.");
    }).catch(() => setAuthError("Network error. Please retry."));
  }, []);

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    const tgUser = tg?.initDataUnsafe?.user;
    if (tgUser?.photo_url) setPhoto(tgUser.photo_url);
    const savedLang = localStorage.getItem("aime-lang");
    if (savedLang && LANGUAGES.some((l) => l.value === savedLang)) setLang(savedLang);
    else if (tgUser?.language_code && LANGUAGES.some((l) => l.value === tgUser.language_code)) setLang(tgUser.language_code);
    const startParam: string = tg?.initDataUnsafe?.start_param ?? "";
    const fromStart = startParam.startsWith("ref_") ? startParam.slice(4) : "";
    setRefCode(localStorage.getItem("aime-ref") || fromStart || "");
    load();
    window.addEventListener("aime:auth", load);
    const onErr = (e: Event) => setAuthError((e as CustomEvent).detail || "Telegram session expired. Please retry authentication.");
    window.addEventListener("aime:auth-error", onErr);
    return () => { window.removeEventListener("aime:auth", load); window.removeEventListener("aime:auth-error", onErr); };
  }, [load]);

  async function retryAuth() {
    const tg = (window as any).Telegram?.WebApp;
    if (!tg?.initData) { setAuthError("Open AIME inside Telegram to verify your account, then retry."); return; }
    setBusy(true);
    const { json } = await postJson("/api/auth/telegram", { initData: tg.initData });
    setBusy(false);
    if (json.ok) { window.dispatchEvent(new Event("aime:auth")); load(); }
    else setAuthError(json.message ?? "Telegram session expired. Please retry authentication.");
  }

  function finish() {
    localStorage.setItem("aime-onboarded", "1");
    router.replace("/app");
  }

  async function next() {
    if (step === 1) { setStep(2); return; }
    if (step === 3) { finish(); return; }
    // Step 2: persist language + referral + claim welcome bonus server-side.
    if (!terms || !me || busy) return;
    setBusy(true);
    localStorage.setItem("aime-lang", lang);
    if (refCode.trim()) localStorage.setItem("aime-ref", refCode.trim().toUpperCase());
    const { json } = await postJson("/api/onboarding", {
      language: lang, referralCode: refCode.trim(), termsAccepted: true,
    });
    setBusy(false);
    if (!json.ok) { setAuthError(json.message ?? "Could not save your setup. Please retry."); return; }
    setAuthError("");
    setWelcomePoints(Number(json.welcomeBonusPoints ?? welcomePoints));
    setWelcomeAwarded(Number(json.welcomeAwarded ?? 0));
    setAlreadyClaimed(Boolean(json.welcomeAlreadyClaimed));
    localStorage.removeItem("aime-ref");
    setStep(3);
  }

  const continueDisabled = busy || (step === 2 && (!terms || !me));
  const bonusShown = welcomeAwarded ?? welcomePoints;

  return <div className="min-h-screen max-w-[430px] mx-auto flex flex-col justify-between p-gutter-xl bg-dark-surface">
    {/* Step Indicator */}
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 rounded-full ${n === step ? "w-6 bg-brand-lime" : n < step ? "w-2 bg-brand-lime" : "w-2 bg-dark-surface-container-highest"}`}></span>))}
      </div>
      <button type="button" onClick={finish} className="font-label text-label-md text-dark-on-surface-variant">Skip</button>
    </header>

    {/* STEP 1: Welcome & Brand */}
    {step === 1 && <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg py-gutter-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/designer/aime-coin.png" alt="AIME Coin" className="w-28 h-28 rounded-full object-cover border-2 border-brand-gold" />
      <div className="flex flex-col gap-gutter-sm">
        <span className="font-label text-label-sm text-brand-lime">WELCOME TO AIME</span>
        <h1 className="font-headline text-display-lg-mobile">Earn Real Points. Build Season 1.</h1>
        <p className="font-body text-body-md text-dark-on-surface-variant">Complete verified tasks, watch voluntary ads, and play 15 skill games to qualify for the future $AIME Solana airdrop.</p>
      </div>
    </main>}

    {/* STEP 2: Telegram Auth & Language */}
    {step === 2 && <main className="flex-1 flex flex-col justify-center gap-gutter-lg py-gutter-xl">
      <div className="text-center flex flex-col gap-1">
        <span className="font-label text-label-sm text-dark-primary">ACCOUNT SETUP</span>
        <h2 className="font-headline text-headline-lg">Confirm Telegram Profile</h2>
      </div>
      <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex items-center gap-gutter-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="Avatar" className="w-12 h-12 rounded-full object-cover" />
        <div>
          <span className="font-title text-title-md block">
            {me?.username ? `@${me.username}` : me?.first_name ?? "Telegram account"}
          </span>
          <span className={`font-label text-label-md ${me ? "text-success" : "text-dark-on-surface-variant"}`}>
            {me ? "Telegram Verified" : "Waiting for Telegram verification"}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-gutter-sm">
        <label htmlFor="lang-select" className="font-label text-label-md">Preferred Language</label>
        <select id="lang-select" value={lang}
          onChange={(e) => { setLang(e.target.value); localStorage.setItem("aime-lang", e.target.value); }}
          className="rounded-xl bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface">
          {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-gutter-sm">
        <label htmlFor="ref-code" className="font-label text-label-md">Referral Code (Optional)</label>
        <input id="ref-code" type="text" placeholder="e.g. GENESIS2026" value={refCode}
          onChange={(e) => setRefCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off"
          className="rounded-xl bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface font-mono text-mono-sm" />
      </div>
      <label className="flex items-start gap-gutter-sm rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md cursor-pointer">
        <input id="terms-check" type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)}
          className="mt-1 rounded bg-dark-surface-container border-dark-outline-variant text-brand-lime focus:ring-0" />
        <span className="font-label text-label-sm text-dark-on-surface-variant">
          I agree to the <Link href="/app/terms" className="underline" onClick={(e) => e.stopPropagation()}>Terms</Link> &amp; <Link href="/app/privacy" className="underline" onClick={(e) => e.stopPropagation()}>Privacy Policy</Link> and understand AIME Points are off-chain reward credits, not cryptocurrency.
        </span>
      </label>
      {authError && <div className="rounded-xl bg-dark-error-container text-dark-on-error-container p-gutter-md flex items-center justify-between gap-gutter-sm">
        <span className="font-label text-label-sm">{authError}</span>
        <button type="button" onClick={retryAuth} disabled={busy} className="underline font-label text-label-sm shrink-0">Retry</button>
      </div>}
    </main>}

    {/* STEP 3: Welcome Bonus */}
    {step === 3 && <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg py-gutter-xl">
      <div className="w-20 h-20 rounded-2xl bg-brand-lime/15 border border-brand-lime flex items-center justify-center">
        <span className="material-symbols-outlined text-brand-lime text-[40px]">redeem</span>
      </div>
      <div className="flex flex-col gap-gutter-sm">
        <span className="font-label text-label-sm text-brand-gold">CONFIGURABLE WELCOME BONUS</span>
        <h2 className="font-headline text-headline-lg">+{bonusShown.toLocaleString()} AIME Points</h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {alreadyClaimed
            ? "Already awarded once after Telegram verification. You’re eligible for Season 1: Genesis Spark."
            : "Awarded once after Telegram verification. You’re eligible for Season 1: Genesis Spark."}
        </p>
      </div>
    </main>}

    {/* Bottom CTA */}
    <footer>
      <button type="button" onClick={next} disabled={continueDisabled}
        className={`w-full py-gutter-lg rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${continueDisabled ? "opacity-40" : ""}`}>
        <span className="font-label text-label-lg">{step === 3 ? "Enter AIME Dashboard" : "Continue"}</span>
      </button>
    </footer>
  </div>;
}
