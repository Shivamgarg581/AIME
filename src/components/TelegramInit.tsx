"use client";
import { useEffect } from "react";
import { postJson } from "./ui";
declare global { interface Window { Telegram?: { WebApp?: any } } }
/**
 * Initializes Telegram Mini App, applies theme/safe-area, exchanges initData
 * for a server session. Renders nothing (designer shell has no status line);
 * screens react to the aime:auth / aime:auth-error window events instead, so
 * data fetched before auto-auth completes reloads once signed in.
 */
export default function TelegramInit() {
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg) return;
    tg.ready(); tg.expand();
    document.documentElement.style.setProperty("--tg-safe-top", `${tg.safeAreaInset?.top ?? 0}px`);
    document.documentElement.style.setProperty("--tg-safe-bottom", `${tg.safeAreaInset?.bottom ?? 0}px`);
    // Bot deep links (startapp=earn|play|referrals|airdrop) route once.
    const startParam: string = tg.initDataUnsafe?.start_param ?? "";
    const routes: Record<string, string> = { earn: "/app/earn", play: "/app/play", referrals: "/app/profile", airdrop: "/app/airdrop" };
    if (routes[startParam] && window.location.pathname === "/app" && !sessionStorage.getItem("aime:deeplink")) {
      sessionStorage.setItem("aime:deeplink", startParam);
      window.location.replace(routes[startParam]);
      return;
    }
    const hashData = new URLSearchParams(window.location.hash.slice(1)).get("tgWebAppData") ?? "";
    const initData = tg.initData || hashData;
    if (initData) postJson("/api/auth/telegram", { initData }).then(({ json }) => {
      if (json.ok) window.dispatchEvent(new CustomEvent("aime:auth", { detail: json.user }));
      else window.dispatchEvent(new CustomEvent("aime:auth-error", { detail: json.message ?? "Sign-in failed" }));
    }).catch(() => window.dispatchEvent(new CustomEvent("aime:auth-error", { detail: "Sign-in failed" })));
  }, []);
  return null;
}
