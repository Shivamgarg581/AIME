"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { GAMES_META } from "./games-data";
import {
  MemoryMatch,
  NumberSequence,
  ReactionRush,
  TriviaBlitz,
  WordScramble,
} from "./games-a";
import {
  ColorClash,
  MathSprint,
  OddOneOut,
  PatternMemory,
  TapTargets,
} from "./games-b";
import {
  EmojiMatch,
  LogicGrid,
  SpeedSort,
  TypingRush,
} from "./games-c";
import { CyberRunner } from "./cyber-runner";
import { ghostBtnCls, primaryBtnCls } from "./shared";
import type { GameProps } from "./shared";
import { formatDuration } from "./utils";

export type GameResult = {
  gameId: string;
  score: number;
  durationMs: number;
  detail?: string;
};

export const GAME_IDS: string[] = GAMES_META.map((game) => game.id);

const GAME_COMPONENTS: Record<string, ComponentType<GameProps>> = {
  "memory-match": MemoryMatch,
  "reaction-rush": ReactionRush,
  "trivia-blitz": TriviaBlitz,
  "number-sequence": NumberSequence,
  "word-scramble": WordScramble,
  "color-clash": ColorClash,
  "tap-targets": TapTargets,
  "math-sprint": MathSprint,
  "pattern-memory": PatternMemory,
  "odd-one-out": OddOneOut,
  "speed-sort": SpeedSort,
  "emoji-match": EmojiMatch,
  "logic-grid": LogicGrid,
  "typing-rush": TypingRush,
  "maze-runner": CyberRunner,
};

const GAME_ICONS: Record<string, string> = {
  "memory-match": "🃏",
  "reaction-rush": "⚡",
  "trivia-blitz": "🧠",
  "number-sequence": "🔢",
  "word-scramble": "🔤",
  "color-clash": "🎨",
  "tap-targets": "🎯",
  "math-sprint": "➗",
  "pattern-memory": "🧩",
  "odd-one-out": "👀",
  "speed-sort": "🏁",
  "emoji-match": "😀",
  "logic-grid": "♟️",
  "typing-rush": "⌨️",
  "maze-runner": "🌀",
};

type Phase = "intro" | "playing" | "finished";

interface FinishedRun {
  score: number;
  detail?: string;
  durationMs: number;
}

/**
 * Playable skill-games shell for AIME.
 *
 * Shows instructions before each run, mounts the selected game, measures
 * duration from the moment the run starts, and calls `onFinish` exactly
 * once per completed run with the final score. Games never award points —
 * the parent is responsible for server session / score validation.
 */
export function GamePlayer({
  gameId,
  onFinish,
  chrome = true,
  onExit,
}: {
  gameId: string;
  onFinish: (r: GameResult) => void;
  /**
   * When false, the parent owns intro/results screens (designer Cyber
   * Runner details + results) and the game starts immediately; only the
   * playable game itself is rendered. Default preserves original behaviour.
   */
  chrome?: boolean;
  onExit?: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(chrome ? "intro" : "playing");
  const [runId, setRunId] = useState(0);
  const [finishedRun, setFinishedRun] = useState<FinishedRun | null>(null);
  const startRef = useRef(0);
  const reportedRef = useRef(false);

  // Keep the latest callback in a ref so `handleComplete` stays referentially
  // stable — timed games key their intervals off it and must not reset
  // whenever the parent re-renders with an inline onFinish.
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // Switching to a different game resets back to its instructions.
  useEffect(() => {
    setPhase(chrome ? "intro" : "playing");
    if (!chrome) startRef.current = Date.now();
    setFinishedRun(null);
    reportedRef.current = false;
  }, [gameId, chrome]);

  const start = useCallback(() => {
    reportedRef.current = false;
    startRef.current = Date.now();
    setFinishedRun(null);
    setRunId((r) => r + 1);
    setPhase("playing");
  }, []);

  const handleComplete = useCallback(
    (score: number, detail?: string) => {
      if (reportedRef.current) return; // onFinish fires once per run
      reportedRef.current = true;
      const durationMs = Math.max(0, Date.now() - startRef.current);
      const finalScore = Math.max(0, Math.round(score));
      setFinishedRun({ score: finalScore, detail, durationMs });
      setPhase("finished");
      onFinishRef.current({ gameId, score: finalScore, durationMs, detail });
    },
    [gameId],
  );

  const meta = GAMES_META.find((game) => game.id === gameId);
  const GameComponent = GAME_COMPONENTS[gameId];

  if (!meta || !GameComponent) {
    return (
      <section className="rounded-3xl border border-aime-rose/40 bg-obsidian-900 p-6 text-center text-white">
        <p className="text-4xl" aria-hidden="true">
          🎮
        </p>
        <h2 className="mt-3 text-xl font-bold">Game not found</h2>
        <p className="mt-2 text-sm text-white/65">
          “{gameId}” is not one of the available games. Pick a game from the
          list and try again.
        </p>
      </section>
    );
  }

  if (!chrome) {
    return phase === "playing"
      ? <GameComponent key={`${gameId}-${runId}`} onComplete={handleComplete} onExit={onExit} />
      : null;
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-obsidian-900 text-white shadow-glow">
      <header className="border-b border-white/10 bg-gradient-to-r from-aime-violet/25 via-obsidian-850 to-aime-blue/20 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="text-3xl" aria-hidden="true">
            {GAME_ICONS[gameId] ?? "🎮"}
          </span>
          <div>
            <h2 className="text-xl font-bold leading-tight">{meta.title}</h2>
            <p className="text-sm text-white/65">{meta.tagline}</p>
          </div>
          {phase === "playing" && (
            <button
              type="button"
              onClick={() => setPhase("intro")}
              className="ml-auto min-h-[44px] rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-white/75 transition hover:border-aime-rose/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue"
            >
              Quit
            </button>
          )}
        </div>
      </header>

      <div className="px-5 py-6 sm:px-7">
        {phase === "intro" && (
          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-aime-blue">
              How to play
            </h3>
            <ol className="mb-5 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-white/85">
              {meta.instructions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mb-6 rounded-2xl border border-aime-gold/30 bg-aime-gold/10 px-4 py-3 text-sm text-aime-gold">
              <strong className="font-semibold">Scoring:</strong> {meta.scoring}
            </p>
            <button type="button" onClick={start} className={`${primaryBtnCls} w-full sm:w-auto`}>
              ▶ Start game
            </button>
          </div>
        )}

        {phase === "playing" && (
          <GameComponent key={`${gameId}-${runId}`} onComplete={handleComplete} />
        )}

        {phase === "finished" && finishedRun && (
          <div className="py-2 text-center">
            <p className="text-5xl" aria-hidden="true">
              🏆
            </p>
            <h3 className="mt-3 text-2xl font-bold">Game complete!</h3>
            {finishedRun.detail && (
              <p className="mx-auto mt-2 max-w-md text-[15px] text-white/70">
                {finishedRun.detail}
              </p>
            )}
            <div className="mx-auto mt-6 flex max-w-sm items-stretch justify-center gap-3">
              <div className="flex-1 rounded-2xl border border-aime-violet/40 bg-aime-violet/10 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/55">
                  Score
                </p>
                <p className="mt-1 text-4xl font-extrabold text-aime-gold">
                  {finishedRun.score}
                </p>
              </div>
              <div className="flex-1 rounded-2xl border border-white/10 bg-obsidian-800 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/55">
                  Time
                </p>
                <p className="mt-1 text-4xl font-extrabold text-aime-blue">
                  {formatDuration(finishedRun.durationMs)}
                </p>
              </div>
            </div>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <button type="button" onClick={start} className={primaryBtnCls}>
                ↻ Play again
              </button>
              <button
                type="button"
                onClick={() => setPhase("intro")}
                className={ghostBtnCls}
              >
                How to play
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
