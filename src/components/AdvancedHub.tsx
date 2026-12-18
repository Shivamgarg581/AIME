"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { leagueForPoints, dailyCombo, comboKey, UPGRADE_CARDS, TEAMS_STATUS } from "@/lib/advanced";

const fmt = (n: number) => Number(n || 0).toLocaleString();

/** Leagues + Daily Combo + Passive Upgrade preview + Teams (honest states). */
export default function AdvancedHub({ points }: { points: number }) {
  const league = leagueForPoints(points);
  const combo = dailyCombo();
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(comboKey()) || "[]")); } catch { setDone([]); }
  }, []);
  const toggle = (id: string) => {
    setDone((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(comboKey(), JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const comboDone = combo.filter((c) => done.includes(c.id)).length;

  return <>
    {/* League */}
    <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md" aria-label="Your league">
      <div className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span className={`material-symbols-outlined text-[26px] ${league.current.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{league.current.icon}</span>
          <div>
            <h2 className="font-title text-title-md">{league.current.name}</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              {league.next ? `${fmt(league.pointsToNext)} PTS to ${league.next.name}` : "Top league reached"}
            </p>
          </div>
        </div>
        <Link href="/app/leaderboard" className="font-label text-label-md text-dark-primary">Leaderboard</Link>
      </div>
      <div className="w-full h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
        <div className="h-full rounded-full bg-brand-gold transition-all" style={{ width: `${league.progressPct}%` }} />
      </div>
    </section>

    {/* Daily Combo */}
    <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md" aria-label="Daily combo">
      <div className="flex items-center justify-between">
        <h2 className="font-title text-title-md">🔥 Daily Combo</h2>
        <span className="font-label text-label-md text-brand-lime tabular-nums">{comboDone}/3 done</span>
      </div>
      <p className="font-body text-body-md text-dark-on-surface-variant">Complete all 3 today. Points come from each verified activity itself.</p>
      <div className="flex flex-col gap-gutter-sm">
        {combo.map((c) => {
          const isDone = done.includes(c.id);
          return (
            <div key={c.id} className="flex items-center justify-between gap-gutter-md rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
              <Link href={c.href} className="flex items-center gap-gutter-sm min-w-0">
                <span className="material-symbols-outlined text-[20px] text-brand-cyan">{c.icon}</span>
                <span className={`font-label text-label-lg ${isDone ? "line-through opacity-60" : ""}`}>{c.label}</span>
              </Link>
              <button type="button" onClick={() => toggle(c.id)} aria-pressed={isDone}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${isDone ? "bg-success/20 text-success" : "bg-dark-surface-container-high border border-dark-outline-variant"}`}>
                {isDone ? "Done ✓" : "Mark done"}
              </button>
            </div>);
        })}
      </div>
      {comboDone === 3 && <p className="font-label text-label-md text-brand-lime">🎉 Combo complete today — come back tomorrow for a new combo!</p>}
    </section>

    {/* Passive Upgrade Cards (preview, honest) */}
    <section className="flex flex-col gap-gutter-md" aria-label="Upgrade cards">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-title-lg">Upgrade Cards</h2>
        <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-brand-violet/20 text-dark-primary">Preview</span>
      </div>
      <div className="grid grid-cols-2 gap-gutter-sm">
        {UPGRADE_CARDS.map((card) => {
          const unlocked = points >= card.unlockPoints;
          return (
            <article key={card.id} className={`rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs ${unlocked ? "" : "opacity-70"}`}>
              <span className="material-symbols-outlined text-[24px] text-brand-gold">{card.icon}</span>
              <h3 className="font-title text-title-md">{card.name}</h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">{card.description}</p>
              <span className="font-label text-label-md text-brand-lime tabular-nums">+{card.previewPerHour} PTS/hr preview</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                {unlocked ? "Unlock level reached — activation coming soon" : `Unlock at ${fmt(card.unlockPoints)} PTS`}
              </span>
            </article>);
        })}
      </div>
      <p className="font-body text-body-md text-dark-on-surface-variant">Passive earning activates only when funded and server-verified — no points are credited from preview cards yet.</p>
    </section>

    {/* Teams placeholder (honest) */}
    <section className="rounded-xl bg-dark-surface-container border border-dashed border-dark-outline-variant p-gutter-lg flex items-center gap-gutter-md" aria-label="Teams coming soon">
      <span className="material-symbols-outlined text-[28px] text-brand-cyan">groups</span>
      <div>
        <h2 className="font-title text-title-md">{TEAMS_STATUS.title} <span className="font-label text-label-sm text-brand-gold">Coming Soon</span></h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">{TEAMS_STATUS.message}</p>
      </div>
    </section>
  </>;
}
