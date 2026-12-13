"use client";
import { useEffect, useState } from "react";
declare global { interface Window { Telegram?: { WebApp?: any } } }
export default function TelegramInit() {
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState("Connecting to Telegram…");
  const [failed, setFailed] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const fail = (message: string) => {
      if (cancelled) return;
      setFailed(true); setStatus(message);
      window.dispatchEvent(new CustomEvent("aime:auth-error", { detail: message }));
    };
    async function run() {
      setFailed(false); setStatus("Connecting to Telegram…");
      for (let i = 0; i < 30 && !window.Telegram?.WebApp?.initData; i++) {
        if (cancelled) return;
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      if (cancelled) return;
      const tg = window.Telegram?.WebApp;
      tg?.ready?.(); tg?.expand?.();
      document.documentElement.style.setProperty("--tg-safe-top", `${tg?.safeAreaInset?.top ?? 0}px`);
      document.documentElement.style.setProperty("--tg-safe-bottom", `${tg?.safeAreaInset?.bottom ?? 0}px`);
      const options = { credentials: "include" as const, cache: "no-store" as const, signal: controller.signal };
      if (tg?.initData) {
        const res = await fetch("/api/auth/telegram", { ...options, method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({initData:tg.initData}) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          fail(json.code === "invalid_init_data" ? "Telegram verification failed. Close and reopen AIME from the official bot." : json.code === "credential_required" ? "Sign-in service is not configured. Contact AIME support." : "Sign-in failed (" + res.status + "). Please retry.");
          return;
        }
      }
      const check = await fetch("/api/me", options);
      if (!check.ok) { fail(!tg?.initData ? "Open AIME using the official Telegram bot to sign in." : "Session could not be verified. Reopen the Mini App or retry."); return; }
      if (cancelled) return;
      setSignedIn(true);
      window.dispatchEvent(new CustomEvent("aime:auth"));
      const routes: Record<string,string> = {earn:"/app/earn",play:"/app/play",referrals:"/app/profile",airdrop:"/app/airdrop"};
      const route = routes[tg?.initDataUnsafe?.start_param ?? ""];
      if (route && window.location.pathname === "/app" && !sessionStorage.getItem("aime:deeplink")) {
        sessionStorage.setItem("aime:deeplink", route); window.location.replace(route);
      }
    }
    run().catch(() => fail("Connection interrupted. Please retry.")).finally(() => clearTimeout(timeout));
    return () => { cancelled = true; controller.abort(); clearTimeout(timeout); };
  }, [attempt]);
  if (signedIn) return null;
  return <section role="status" className="mx-4 mt-3 rounded-xl border border-dark-outline-variant bg-dark-surface-container p-4">
    <p className="text-sm text-dark-on-surface">{status}</p>
    {failed && <div className="mt-3 flex flex-wrap gap-3"><button type="button" className="rounded-full bg-brand-lime px-4 py-2 text-sm font-bold text-black" onClick={() => retry(n=>n+1)}>Retry sign-in</button><a href="https://t.me/OfficialAimeBot" className="rounded-full border border-dark-outline-variant px-4 py-2 text-sm">Open Telegram bot</a></div>}
  </section>;
}
