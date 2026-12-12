"use client";
import { useEffect, useState } from "react";
import { postJson } from "./ui";
declare global { interface Window { Telegram?: { WebApp?: any } } }
/** Initializes Telegram Mini App, applies theme/safe-area, exchanges initData for a server session. */
export default function TelegramInit() {
  const [status, setStatus] = useState<string>("");
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg) { setStatus("Open inside Telegram to sign in automatically. In a normal browser, account features stay locked."); return; }
    tg.ready(); tg.expand();
    document.documentElement.style.setProperty("--tg-safe-top", `${tg.safeAreaInset?.top ?? 0}px`);
    document.documentElement.style.setProperty("--tg-safe-bottom", `${tg.safeAreaInset?.bottom ?? 0}px`);
    if (tg.initData) postJson("/api/auth/telegram", { initData: tg.initData }).then(({ json }) => {
      setStatus(json.ok ? `Signed in as @${json.user?.username ?? json.user?.telegramId}` : (json.message ?? "Sign-in failed"));
    });
  }, []);
  return status ? <p className="px-4 pt-2 text-center text-xs text-white/60">{status}</p> : null;
}
