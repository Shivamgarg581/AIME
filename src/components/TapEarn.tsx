"use client";
/**
 * Tap & Earn (designer Obsidian Dark style). Taps are batched locally and
 * submitted to /api/tap; the server decides accepted taps, energy and
 * points (caps + anti-bot). Local counters are display only.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { postJson, useApi } from "@/components/ui";
import { DesignerNotice, fmt } from "@/components/designer";
import { TAP } from "@/lib/tap";

export default function TapEarn() {
  const api = useApi<any>("/api/tap");
  const [energy, setEnergy] = useState<number | null>(null);
  const [pointsToday, setPointsToday] = useState(0);
  const [tapsToday, setTapsToday] = useState(0);
  const [balance, setBalance] = useState<number | null>(null);
  const [pending, setPending] = useState(0);
  const [floats, setFloats] = useState<{ id: number; x: number }[]>([]);
  const [msg, setMsg] = useState("");
  const pendingRef = useRef(0);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!api.data) return;
    setEnergy(api.data.energy);
    setPointsToday(api.data.pointsToday ?? 0);
    setTapsToday(api.data.tapsToday ?? 0);
    setBalance(api.data.pointsBalance ?? null);
  }, [api.data]);

  // Energy regen display tick (server remains authoritative).
  useEffect(() => {
    const t = setInterval(() =>
      setEnergy((e) => (e === null ? e : Math.min(TAP.maxEnergy, e + 1))),
    TAP.energyRegenSeconds * 1000);
    return () => clearInterval(t);
  }, []);

  const flush = useCallback(async () => {
    if (sendingRef.current || pendingRef.current <= 0) return;
    sendingRef.current = true;
    const taps = Math.min(pendingRef.current, TAP.maxBatchTaps);
    pendingRef.current -= taps;
    setPending(pendingRef.current);
    const { json } = await postJson("/api/tap", {
      taps,
      idempotencyKey: `tap-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    });
    sendingRef.current = false;
    if (json.ok) {
      setEnergy(json.energy);
      setTapsToday(json.taps_today ?? tapsToday);
      setPointsToday(json.points_today ?? pointsToday);
      if (json.pointsBalance !== null) setBalance(json.pointsBalance);
      setMsg(
        json.rejected_reason === "tap_rate_too_fast"
          ? "Too fast — batch rejected by anti-bot. Tap at a human pace."
          : json.rejected_reason === "out_of_energy"
            ? "Out of energy — it refills over time."
            : json.rejected_reason === "daily_cap_reached"
              ? "Daily Tap & Earn cap reached. Come back tomorrow."
              : json.points > 0 ? `+${json.points} PTS credited` : "",
      );
    } else {
      setMsg(json.message ?? "Sign in with Telegram to earn points.");
    }
    if (pendingRef.current > 0) void flush();
  }, [pointsToday, tapsToday]);

  function tap(e: React.PointerEvent<HTMLButtonElement>) {
    if (energy !== null && energy - pendingRef.current <= 0) {
      setMsg("Out of energy — it refills over time.");
      return;
    }
    pendingRef.current += 1;
    setPending(pendingRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    setFloats((f) => [...f.slice(-12), { id, x: e.clientX - rect.left }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 700);
    if (pendingRef.current >= 20) void flush();
  }

  useEffect(() => {
    const t = setInterval(() => void flush(), 3000);
    return () => clearInterval(t);
  }, [flush]);

  const shownEnergy = energy === null ? null : Math.max(0, energy - pending);
  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex items-end justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm text-brand-lime">TAP &amp; EARN</span>
          <h1 className="font-headline text-headline-lg">Tap the Coin</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            {TAP.tapsPerPoint} taps = 1 point · daily cap {fmt(TAP.dailyPointCap)} PTS
          </p>
        </div>
        <span className="font-label text-label-md text-brand-gold tabular-nums">
          {balance === null ? "—" : `${fmt(balance)} PTS`}
        </span>
      </section>

      {api.error && <DesignerNotice message={api.error} />}

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-md">
        <div className="relative">
          <button type="button" onPointerDown={tap} aria-label="Tap the AIME coin"
            className="relative w-56 h-56 rounded-full active:scale-95 transition-transform duration-state-change select-none touch-manipulation">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="AIME coin" draggable={false}
              className="w-full h-full rounded-full object-cover border-4 border-brand-gold pointer-events-none" />
          </button>
          {floats.map((f) => (
            <span key={f.id} className="absolute -top-2 font-headline text-title-md text-brand-lime animate-ping pointer-events-none"
              style={{ left: f.x }}>+1</span>
          ))}
        </div>
        <div className="w-full flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-dark-on-surface-variant">Energy</span>
            <span className="font-label text-label-md text-brand-cyan tabular-nums">
              {shownEnergy === null ? "—" : `${fmt(shownEnergy)} / ${fmt(TAP.maxEnergy)}`}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
            <div className="h-full rounded-full bg-brand-cyan transition-all"
              style={{ width: `${shownEnergy === null ? 0 : (shownEnergy / TAP.maxEnergy) * 100}%` }} />
          </div>
          <p className="font-label text-label-sm text-dark-on-surface-variant">
            Energy refills 1 every {TAP.energyRegenSeconds}s · {fmt(tapsToday)} taps today · +{fmt(pointsToday)} PTS today
            {pending > 0 ? ` · ${pending} taps sending…` : ""}
          </p>
        </div>
        {msg && <p className="font-label text-label-md text-dark-on-surface-variant text-center">{msg}</p>}
      </section>

      <section className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-lg">
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Points are verified by the server with energy, daily caps and anti-bot
          rate checks. AIME Points are platform points — rewards come from real
          settled revenue, shared by points.
        </p>
      </section>
    </div>
  );
}
