"use client";

/**
 * Cyber Runner — the real playable 3-lane runner behind the designer
 * in-game screen (aime_cyber_runner_in_game.html). Registered under the
 * existing "maze-runner" catalog id, so server session creation, score
 * caps (max 900) and points validation are unchanged. The component
 * renders the designer HUD / arena / lane controls / pause overlay
 * exactly; score, earned-points preview, multiplier and lives are live
 * game state, never mock values.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameProps } from "./shared";
import { pointsForScore } from "@/lib/games";

export const CYBER_RUNNER_ID = "maze-runner";
const MAX_SCORE = 900;
const W = 358;
const H = 460;
const PLAYER_Y = H - 64;

type Entity = { lane: number; y: number; kind: "coin" | "barrier"; taken: boolean };

export function CyberRunner({ onComplete, onExit }: GameProps & { onExit?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const state = useRef({
    lane: 1, entities: [] as Entity[], score: 0, coins: 0, lives: 3,
    speed: 150, spawnIn: 0.9, invulnerableUntil: 0, done: false, last: 0,
  });
  const pausedRef = useRef(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const multiplier = Math.min(5, 1 + Math.floor(coins / 8));
  const earnedPreview = pointsForScore(CYBER_RUNNER_ID, score);

  const finish = useCallback(() => {
    const s = state.current;
    if (s.done) return;
    s.done = true;
    completeRef.current(Math.min(MAX_SCORE, Math.floor(s.score)), `coins:${s.coins}`);
  }, []);

  const setLane = useCallback((lane: number) => {
    if (pausedRef.current || state.current.done) return;
    state.current.lane = Math.max(0, Math.min(2, lane));
  }, []);

  const togglePause = useCallback((next: boolean) => {
    if (state.current.done) return;
    pausedRef.current = next;
    state.current.last = 0; // avoid a time jump on resume
    setPaused(next);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") { e.preventDefault(); setLane(state.current.lane - 1); }
      if (k === "arrowright" || k === "d") { e.preventDefault(); setLane(state.current.lane + 1); }
      if (k === "arrowup" || k === "w") { e.preventDefault(); setLane(1); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setLane]);

  useEffect(() => {
    let raf = 0;
    const laneX = (lane: number) => (W / 6) + lane * (W / 3);
    function draw(ctx: CanvasRenderingContext2D, now: number) {
      const s = state.current;
      ctx.clearRect(0, 0, W, H);
      for (const ent of s.entities) {
        const x = laneX(ent.lane);
        if (ent.kind === "coin") {
          ctx.beginPath(); ctx.arc(x, ent.y, 14, 0, Math.PI * 2);
          ctx.fillStyle = "#F5B82E"; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = "#BB8800"; ctx.stroke();
          ctx.fillStyle = "#412D00"; ctx.font = "bold 13px sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("A", x, ent.y + 1);
        } else {
          const bw = 74, bh = 26;
          ctx.fillStyle = "#201E28";
          ctx.strokeStyle = "#FFB4AB"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(x - bw / 2, ent.y - bh / 2, bw, bh, 6);
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(255,180,171,.55)"; ctx.lineWidth = 3;
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(x + i * 16 - 6, ent.y + bh / 2 - 3);
            ctx.lineTo(x + i * 16 + 6, ent.y - bh / 2 + 3);
            ctx.stroke();
          }
        }
      }
      // Runner
      const blink = now < s.invulnerableUntil && Math.floor(now / 120) % 2 === 0;
      if (!blink) {
        const x = laneX(s.lane);
        ctx.fillStyle = "#7C5CFF";
        ctx.beginPath(); ctx.roundRect(x - 17, PLAYER_Y - 30, 34, 44, 12); ctx.fill();
        ctx.fillStyle = "#B8FF2E";
        ctx.beginPath(); ctx.roundRect(x - 12, PLAYER_Y - 24, 24, 9, 4); ctx.fill();
        ctx.fillStyle = "#22D3EE";
        ctx.beginPath(); ctx.roundRect(x - 14, PLAYER_Y + 16, 10, 12, 4); ctx.fill();
        ctx.beginPath(); ctx.roundRect(x + 4, PLAYER_Y + 16, 10, 12, 4); ctx.fill();
      }
    }
    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const s = state.current;
      if (pausedRef.current || s.done) { draw(ctx, now); return; }
      if (!s.last) s.last = now;
      const dt = Math.min(0.05, (now - s.last) / 1000);
      s.last = now;
      s.speed = Math.min(340, s.speed + dt * 7);
      s.score = Math.min(MAX_SCORE, s.score + dt * 9 * (1 + Math.floor(s.coins / 8)));
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        s.spawnIn = Math.max(0.55, 1.05 - s.speed / 700) * (0.8 + Math.random() * 0.5);
        const lane = Math.floor(Math.random() * 3);
        s.entities.push({ lane, y: -24, kind: Math.random() < 0.45 ? "coin" : "barrier", taken: false });
      }
      for (const ent of s.entities) {
        ent.y += s.speed * dt;
        if (!ent.taken && ent.lane === s.lane && Math.abs(ent.y - PLAYER_Y) < 34) {
          ent.taken = true;
          if (ent.kind === "coin") {
            s.coins += 1;
            s.score = Math.min(MAX_SCORE, s.score + 12 * Math.min(5, 1 + Math.floor(s.coins / 8)));
            setCoins(s.coins);
          } else if (now >= s.invulnerableUntil) {
            s.lives -= 1;
            s.invulnerableUntil = now + 1400;
            setLives(s.lives);
            if (s.lives <= 0) { draw(ctx, now); finish(); return; }
          }
        }
      }
      s.entities = s.entities.filter((e) => !e.taken && e.y < H + 40);
      setScore(Math.floor(s.score));
      draw(ctx, now);
      if (s.score >= MAX_SCORE) finish();
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [finish]);

  return (
    <div className="select-none">
      {/* In-Game Top HUD */}
      <header className="z-20 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border border-dark-outline-variant rounded-t-2xl">
        <button type="button" onClick={() => togglePause(true)} aria-label="Pause game" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">pause</span>
        </button>
        <div className="flex items-center gap-gutter-lg">
          <div className="flex flex-col items-center">
            <span className="font-label text-label-sm text-dark-on-surface-variant">SCORE</span>
            <span className="font-headline text-title-lg tabular-nums">{score.toLocaleString()}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-label text-label-sm text-dark-on-surface-variant">EARNED</span>
            <span className="font-headline text-title-lg text-brand-gold tabular-nums">+{earnedPreview} PTS</span>
          </div>
        </div>
        <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <span className="font-label text-label-md text-brand-lime tabular-nums">{multiplier}x</span>
        </span>
      </header>
      {/* Interactive 3-Lane Game Arena */}
      <main className="flex flex-col justify-between p-page-margin gap-gutter-md relative bg-dark-surface-container-lowest border-x border-b border-dark-outline-variant rounded-b-2xl">
        <div className="flex-1 min-h-[460px] rounded-2xl bg-dark-surface border border-dark-outline-variant relative overflow-hidden flex flex-col justify-between p-gutter-md">
          <div className="absolute inset-0 grid grid-cols-3 pointer-events-none">
            <div className="border-r border-dark-outline-variant/40" />
            <div className="border-r border-dark-outline-variant/40" />
            <div />
          </div>
          <canvas ref={canvasRef} width={W} height={H} className="w-full h-full block relative z-10" aria-label="Cyber Runner arena. Tap Left, Center or Right to dodge barriers and collect coins." />
          <div className="relative z-10 flex items-center justify-between px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant">
            <span className="font-label text-label-sm text-dark-on-surface-variant">Tap lanes below to dodge</span>
            <span className="font-label text-label-sm text-brand-cyan tabular-nums">{lives} {lives === 1 ? "Life" : "Lives"}</span>
          </div>
        </div>
        {/* Tactile Lane Controls */}
        <div className="grid grid-cols-3 gap-gutter-sm">
          <button type="button" onClick={() => setLane(0)} className="py-gutter-lg rounded-xl bg-dark-surface-container border border-dark-outline-variant active:bg-dark-surface-container-high flex items-center justify-center gap-1">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="font-label text-label-md">Left</span>
          </button>
          <button type="button" onClick={() => setLane(1)} className="py-gutter-lg rounded-xl bg-dark-surface-container border border-dark-outline-variant active:bg-dark-surface-container-high flex items-center justify-center gap-1">
            <span className="material-symbols-outlined text-[20px]">arrow_upward</span>
            <span className="font-label text-label-md">Center</span>
          </button>
          <button type="button" onClick={() => setLane(2)} className="py-gutter-lg rounded-xl bg-dark-surface-container border border-dark-outline-variant active:bg-dark-surface-container-high flex items-center justify-center gap-1">
            <span className="font-label text-label-md">Right</span>
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </button>
        </div>
      </main>
      {/* Pause Overlay Modal */}
      {paused && (
        <div className="fixed inset-0 z-40 bg-dark-surface-container-lowest/90 flex items-center justify-center p-page-margin">
          <div className="w-full max-w-[340px] rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md text-center">
            <span className="material-symbols-outlined text-dark-primary text-[36px] mx-auto">pause_circle</span>
            <h2 className="font-headline text-headline-md">Run Paused</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">Your current score and AIME Points are saved.</p>
            <button type="button" onClick={() => togglePause(false)} className="w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
              <span className="font-label text-label-lg">Resume Run</span>
            </button>
            <button type="button" onClick={finish} className="w-full py-gutter-md rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface">
              <span className="font-label text-label-lg">Finish &amp; Claim</span>
            </button>
            <button type="button" onClick={() => onExit?.()} className="py-gutter-xs text-dark-on-surface-variant">
              <span className="font-label text-label-md">Exit to Game Details</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
