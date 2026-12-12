"use client";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
export default function Settings() {
  const [lang, setLang] = useState("en"); const [theme, setTheme] = useState("dark");
  useEffect(() => { setLang(localStorage.getItem("aime-lang") ?? "en"); setTheme(localStorage.getItem("aime-theme") ?? "dark"); }, []);
  return <><h1 className="text-2xl font-black">Settings</h1>
    <Card><label className="text-sm">Language / भाषा</label>
      <select value={lang} onChange={(e) => { setLang(e.target.value); localStorage.setItem("aime-lang", e.target.value); }} className="glass mt-1 w-full rounded-xl px-3 py-2">
        <option value="en">English</option><option value="hi">हिन्दी</option></select>
      <label className="mt-4 block text-sm">Theme</label>
      <select value={theme} onChange={(e) => { setTheme(e.target.value); localStorage.setItem("aime-theme", e.target.value); }} className="glass mt-1 w-full rounded-xl px-3 py-2">
        <option value="dark">Obsidian Dark</option><option value="light">Light (coming with designer assets)</option></select>
      <p className="mt-3 text-xs text-white/50">Account, points and wallet are stored server-side and follow you across devices once Telegram + Supabase are connected.</p></Card></>;
}
