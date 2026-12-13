"use client";
import { useEffect, useState } from "react";
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`glass rounded-2xl p-4 ${className}`}>{children}</div>;
}
export function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-aime-violet/40 bg-aime-violet/15 px-2 py-0.5 text-xs">{children}</span>;
}
export function SetupNotice({ message }: { message?: string }) {
  return <Card className="border-aime-gold/40"><p className="font-semibold text-aime-gold">Setup required</p>
    <p className="mt-1 text-sm text-white/70">{message ?? "This screen needs Supabase + Telegram credentials configured (docs/SETUP.md). Real data will appear here — nothing is simulated."}</p></Card>;
}
export type ApiState<T> = { loading: boolean; data: T | null; error: string | null; code: string | null };
export function useApi<T>(url: string): ApiState<T> & { reload: () => void } {
  const [state, setState] = useState<ApiState<T>>({ loading: true, data: null, error: null, code: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    fetch(url, { cache: "no-store", credentials: "include", signal: controller.signal }).then(async (r) => { const j = await r.json().catch(() => ({}));
      if (!alive) return;
      if (r.ok && j.ok) setState({ loading: false, data: j as T, error: null, code: null });
      else setState({ loading: false, data: null, error: j.message ?? `Request failed (${r.status})`, code: j.code ?? null });
    }).catch(() => alive && setState({ loading: false, data: null, error: "Network error", code: null }));
    const refresh = () => setTick(t => t + 1);
    window.addEventListener("aime:auth", refresh);
    return () => { alive = false; controller.abort(); window.removeEventListener("aime:auth", refresh); };
  }, [url, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}
export async function postJson(url: string, body: unknown) {
  try {
    const r = await fetch(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, message: "Unexpected server response. Please retry." }));
    return { status: r.status, json: j as Record<string, any> };
  } catch { return { status: 0, json: { ok: false, message: "Connection interrupted. Check your connection and retry." } as Record<string, any> }; }
}
export function Loading() { return <div className="animate-pulse space-y-3"><div className="glass h-24 rounded-2xl" /><div className="glass h-24 rounded-2xl" /></div>; }
