"use client";

import type { ReactNode } from "react";

/**
 * Internal contract between GamePlayer (the shell) and each game.
 * A game calls onComplete exactly once with its final score
 * (higher is better) and an optional human-readable detail line.
 * Games never award points — the parent/server handles that.
 */
export interface GameProps {
  onComplete: (score: number, detail?: string) => void;
  /** Optional: leave without completing (e.g. Cyber Runner pause exit). */
  onExit?: () => void;
}

export const choiceCls =
  "min-h-[52px] rounded-2xl border border-white/10 bg-obsidian-800 px-4 py-3 text-left text-base font-medium text-white transition hover:border-aime-violet/70 hover:bg-obsidian-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

export const primaryBtnCls =
  "min-h-[52px] rounded-2xl bg-aime-violet px-6 py-3 text-base font-semibold text-white shadow-glow transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const ghostBtnCls =
  "min-h-[48px] rounded-2xl border border-white/15 bg-transparent px-5 py-2.5 text-sm font-medium text-white/80 transition hover:border-aime-blue/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const inputCls =
  "min-h-[52px] w-full rounded-2xl border border-white/15 bg-obsidian-950 px-4 py-3 text-base text-white placeholder:text-white/35 focus:border-aime-violet focus:outline-none focus:ring-2 focus:ring-aime-violet/40";

export function StatBar({
  items,
}: {
  items: { label: string; value: string }[];
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" aria-live="polite">
      {items.map((item) => (
        <span
          key={item.label}
          className="rounded-full border border-white/10 bg-obsidian-800 px-3 py-1.5 text-sm text-white/70"
        >
          {item.label}{" "}
          <strong className="font-semibold text-white">{item.value}</strong>
        </span>
      ))}
    </div>
  );
}

export function Feedback({ children, good }: { children: ReactNode; good?: boolean }) {
  return (
    <p
      aria-live="polite"
      className={`mt-4 min-h-[24px] text-center text-sm font-medium ${
        good === undefined
          ? "text-white/60"
          : good
            ? "text-aime-emerald"
            : "text-aime-rose"
      }`}
    >
      {children}
    </p>
  );
}

/** Progress dots for round-based games. */
export function RoundDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="mb-4 flex justify-center gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2 w-2 rounded-full ${
            i < current
              ? "bg-aime-emerald"
              : i === current
                ? "bg-aime-gold"
                : "bg-white/15"
          }`}
        />
      ))}
    </div>
  );
}
