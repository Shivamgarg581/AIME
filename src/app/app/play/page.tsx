"use client";
/**
 * Play Hub + Cyber Runner details / in-game / results.
 * Layout/copy from designer files aime_play_hub.html,
 * aime_cyber_runner_details.html, aime_cyber_runner_in_game.html and
 * aime_game_results.html, bound to real data: all 15 catalog games,
 * real best scores (/api/games/scores), server game sessions and
 * server-validated score submission. Mock tournament pool / best
 * scores / points are replaced with real values or honest states.
 */
import { useCallback, useState } from "react";
import Link from "next/link";
import { postJson, useApi } from "@/components/ui";
import { GAME_CATALOG, pointsForScore, type GameDefinition } from "@/lib/games";
import { GamePlayer, type GameResult } from "@/components/games/GamePlayer";
import { DesignerNotice, fmt } from "@/components/designer";
import { AdBanner, showGameCompleteAd } from "@/components/AdReward";

const RUNNER = "maze-runner"; // Cyber Runner catalog id (server caps unchanged)
const CHIPS = ["All (15)", "Arcade", "Puzzle", "Strategy"] as const;
const CHIP_CATEGORIES: Record<string, string[]> = {
  Arcade: ["reflex", "focus"], Puzzle: ["memory", "logic"],
  Strategy: ["knowledge", "language", "math"],
};
const TILE_ICONS: Record<string, string> = {
  "memory-match": "psychology", "reaction-rush": "bolt", "trivia-blitz": "quiz",
  "number-sequence": "pin", "word-scramble": "spellcheck", "color-clash": "palette",
  "tap-targets": "ads_click", "math-sprint": "calculate", "pattern-memory": "grid_view",
  "odd-one-out": "visibility", "speed-sort": "conversion_path", "emoji-match": "diamond",
  "logic-grid": "chess", "typing-rush": "keyboard", "maze-runner": "sprint",
};
const TILE_COLORS = ["text-brand-violet", "text-brand-lime", "text-brand-gold", "text-brand-cyan"];

type View = "hub" | "details" | "playing" | "results";
type PendingResult = GameResult & { coins: number | null; isBest: boolean };

export default function Play() {
  const scores = useApi<any>("/api/games/scores");
  const [view, setView] = useState<View>("hub");
  const [chip, setChip] = useState<string>("All (15)");
  const [active, setActive] = useState<string>(RUNNER);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionMsg, setSessionMsg] = useState("");
  const [result, setResult] = useState<PendingResult | null>(null);
  const [claimState, setClaimState] = useState<"idle" | "claiming" | "claimed" | "failed">("idle");
  const [claimMsg, setClaimMsg] = useState("");
  const [runKey, setRunKey] = useState(0);

  const stats = scores.data?.games ?? {};
  const best = (id: string) => stats[id]?.best ?? 0;
  const runnerStats = stats[RUNNER] ?? { best: 0, playsToday: 0, pointsEarned: 0 };
  const game = GAME_CATALOG.find((g) => g.id === active) ?? GAME_CATALOG[0];
  const visible = chip === "All (15)" ? GAME_CATALOG
    : GAME_CATALOG.filter((g) => CHIP_CATEGORIES[chip]?.includes(g.category));

  const startSession = useCallback(async (gameId: string) => {
    setSessionId(null); setSessionMsg("");
    const { json } = await postJson("/api/games/session", { gameId });
    if (json.ok) setSessionId(json.session?.id ?? json.session?.session_id ?? null);
    else setSessionMsg(json.message ?? "Server session unavailable — you can play, but points need the backend configured.");
  }, []);

  async function play(gameId: string) {
    setActive(gameId); setResult(null); setClaimState("idle"); setClaimMsg("");
    setRunKey((k) => k + 1); setView("playing");
    await startSession(gameId);
  }

  function finish(r: GameResult) {
    const coins = r.detail?.startsWith("coins:") ? Number(r.detail.slice(6)) : null;
    setResult({ ...r, coins, isBest: r.score > best(r.gameId) });
    setClaimState("idle"); setClaimMsg(sessionMsg);
    setView("results");
    setTimeout(showGameCompleteAd, 2500); // end-of-game interstitial, capped
  }

  /** Claim = submit the score to the server for validation + points. */
  async function claim(): Promise<boolean> {
    if (!result || claimState === "claimed") return claimState === "claimed";
    if (!sessionId) {
      setClaimState("failed");
      setClaimMsg(sessionMsg || "Points not credited: no server session (backend not configured).");
      return false;
    }
    setClaimState("claiming");
    const { json } = await postJson("/api/games/submit", {
      gameId: result.gameId, score: result.score, durationMs: result.durationMs, sessionId,
    });
    if (json.ok) {
      setClaimState("claimed");
      setClaimMsg(`Score verified — +${json.points} points credited.`);
      scores.reload();
      return true;
    }
    setClaimState("failed");
    setClaimMsg(json.message ?? "Score rejected by server validation.");
    return false;
  }

  async function playAgain() { await claim(); await play(active); }
  async function backToArcade() { await claim(); setView("hub"); scores.reload(); }

  /* ---------- Cyber Runner details (aime_cyber_runner_details.html) ---------- */
  if (view === "details") {
    const runsToday = Math.min(3, runnerStats.playsToday ?? 0);
    return (
      <div className="flex flex-col gap-gutter-lg">
        <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
          <button type="button" aria-label="Back to Play Hub" onClick={() => setView("hub")} className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <span className="font-title text-title-md">Cyber Runner</span>
          <Link href="/app/leaderboard" aria-label="Game leaderboard" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
            <span className="material-symbols-outlined text-[20px]">leaderboard</span>
          </Link>
        </header>
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant overflow-hidden">
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="Cyber Runner" className="w-full h-48 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container via-dark-surface-container/40 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
              <div>
                <span className="font-label text-label-sm text-brand-lime">ARCADE · WEEKLY CUP</span>
                <h1 className="font-headline text-headline-lg">Cyber Runner</h1>
              </div>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant">
                <span className="font-label text-label-md text-brand-gold tabular-nums">Up to +45 PTS</span>
              </span>
            </div>
          </div>
          <div className="p-gutter-lg grid grid-cols-3 gap-gutter-sm">
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
              <span className="font-title text-title-md tabular-nums block">{fmt(runnerStats.best)}</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">Your Best</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
              <span className="font-title text-title-md text-brand-cyan tabular-nums block">{scores.data?.cupRank ? `#${scores.data.cupRank}` : "—"}</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">Cup Rank</span>
            </div>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm text-center">
              <span className="font-title text-title-md text-brand-gold tabular-nums block">{fmt(runnerStats.pointsEarned)}</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">PTS Earned</span>
            </div>
          </div>
        </section>
        <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-brand-gold text-[20px]">military_tech</span>
              <h2 className="font-title text-title-md">Daily Run Challenge</h2>
            </div>
            <span className="font-label text-label-md text-brand-lime tabular-nums">{runsToday} / 3 Runs</span>
          </div>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            {runsToday >= 3 ? "Daily challenge complete — keep running to raise your best score."
              : `Complete ${3 - runsToday} more ${3 - runsToday === 1 ? "run" : "runs"} today to finish the daily challenge.`}
          </p>
          <div className="w-full h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
            <div className="h-full rounded-full bg-brand-lime" style={{ width: `${(runsToday / 3) * 100}%` }} />
          </div>
        </section>
        <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">How to Play</h2>
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-md">
              <span className="w-8 h-8 rounded-lg bg-dark-surface-container-high flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-dark-primary text-[18px]">swipe</span>
              </span>
              <p className="font-body text-body-md text-dark-on-surface-variant">Tap Left, Center, or Right lanes to dodge obsidian barriers.</p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="w-8 h-8 rounded-lg bg-dark-surface-container-high flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-brand-gold text-[18px]">toll</span>
              </span>
              <p className="font-body text-body-md text-dark-on-surface-variant">Collect AIME Coins to build your run multiplier and score.</p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="w-8 h-8 rounded-lg bg-dark-surface-container-high flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-brand-lime text-[18px]">verified</span>
              </span>
              <p className="font-body text-body-md text-dark-on-surface-variant">Skill-based rewards only — no entry fees or wagering.</p>
            </div>
          </div>
        </section>
        <button type="button" onClick={() => play(RUNNER)} className="mt-auto w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-full bg-dark-secondary-container text-dark-on-secondary-container hover:opacity-90 active:scale-95 transition-transform duration-state-change">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">play_arrow</span>
          <span className="font-label text-label-lg">Start Run</span>
        </button>
      </div>
    );
  }

  /* ---------- In-game (runner HUD is inside CyberRunner) ---------- */
  if (view === "playing") {
    if (active === RUNNER)
      return <GamePlayer key={runKey} gameId={RUNNER} chrome={false} onFinish={finish} onExit={() => setView("details")} />;
    return (
      <div className="flex flex-col gap-gutter-lg">
        <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
          <button type="button" aria-label="Back to Play Hub" onClick={() => setView("hub")} className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <span className="font-title text-title-md">{game.name}</span>
          <span className="w-9 h-9" />
        </header>
        {sessionMsg && <DesignerNotice message={sessionMsg} />}
        <GamePlayer key={runKey} gameId={active} onFinish={finish} />
      </div>
    );
  }

  /* ---------- Results (aime_game_results.html) ---------- */
  if (view === "results" && result) {
    const previewPts = pointsForScore(result.gameId, result.score);
    const runsDone = Math.min(3, (runnerStats.playsToday ?? 0) + (claimState === "claimed" ? 0 : 1));
    return (
      <div className="flex flex-col gap-gutter-lg">
        <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
          <button type="button" aria-label="Back to Play Hub" onClick={backToArcade} className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <span className="font-title text-title-md">Run Complete</span>
          <span className="w-9 h-9" />
        </header>
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <div className="w-16 h-16 rounded-2xl bg-brand-lime/15 border border-brand-lime flex items-center justify-center">
            <span className="material-symbols-outlined text-brand-lime text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
          </div>
          {result.isBest && result.score > 0 && (
            <span className="px-gutter-md py-gutter-xs rounded-full bg-success/15 text-success">
              <span className="font-label text-label-sm">New Personal Best</span>
            </span>
          )}
          <div>
            <span className="font-label text-label-md text-dark-on-surface-variant block">FINAL SCORE</span>
            <h1 className="font-headline text-display-lg-mobile tabular-nums">{fmt(result.score)}</h1>
          </div>
          <div className="w-full pt-gutter-md border-t border-dark-outline-variant flex items-center justify-between">
            <span className="font-body text-body-md text-dark-on-surface-variant">AIME Points Earned</span>
            <span className="font-headline text-title-lg text-brand-gold tabular-nums">+{previewPts} PTS</span>
          </div>
        </section>
        <section className="grid grid-cols-2 gap-gutter-md">
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">{result.coins !== null ? "Coins Collected" : "Time"}</span>
            <span className="font-headline text-title-lg tabular-nums">
              {result.coins !== null ? fmt(result.coins) : `${Math.round(result.durationMs / 1000)}s`}
            </span>
          </div>
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">{result.gameId === RUNNER ? "Daily Challenge" : "Your Best"}</span>
            <span className="font-headline text-title-lg text-brand-lime tabular-nums">
              {result.gameId === RUNNER ? `${runsDone} / 3 Done` : fmt(Math.max(best(result.gameId), result.score))}
            </span>
          </div>
        </section>
        {claimMsg && (
          <p className={`font-label text-label-md ${claimState === "claimed" ? "text-success" : "text-dark-on-surface-variant"}`}>{claimMsg}</p>
        )}
        <div className="mt-auto flex flex-col gap-gutter-md">
          <button type="button" onClick={claim} disabled={claimState === "claiming" || claimState === "claimed"}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-full bg-dark-secondary-container text-dark-on-secondary-container hover:opacity-90 active:scale-95 transition-transform duration-state-change disabled:opacity-60">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">redeem</span>
            <span className="font-label text-label-lg tabular-nums">
              {claimState === "claimed" ? "Claimed" : claimState === "claiming" ? "Claiming…" : `Claim +${previewPts} PTS`}
            </span>
          </button>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button type="button" onClick={playAgain} className="py-gutter-md rounded-full bg-dark-surface-container border border-dark-outline-variant text-center">
              <span className="font-label text-label-lg">Play Again</span>
            </button>
            <button type="button" onClick={backToArcade} className="py-gutter-md rounded-full bg-dark-surface-container border border-dark-outline-variant text-center">
              <span className="font-label text-label-lg">Back to Arcade</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Play Hub (aime_play_hub.html) ---------- */
  const featured: GameDefinition[] = [
    GAME_CATALOG.find((g) => g.id === "memory-match")!,
    GAME_CATALOG.find((g) => g.id === RUNNER)!,
  ];
  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg">AIME Arcade</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">Skill-based games · Earn points, no wagering</p>
        </div>
        <span className="font-label text-label-md text-brand-cyan tabular-nums">15 Games</span>
      </section>

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant overflow-hidden">
        <div className="grid grid-cols-12 items-center gap-gutter-md p-gutter-lg">
          <div className="col-span-7 flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-brand-lime">WEEKLY TOURNAMENT</span>
            <h2 className="font-headline text-headline-md">Cyber Runner Cup</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              {scores.data?.cupRank
                ? `Your cup rank is #${scores.data.cupRank} of ${fmt(scores.data.cupPlayers)} players`
                : "Ranked by your best verified Cyber Runner score"}
            </p>
            <button type="button" onClick={() => setView("details")} className="self-start mt-1 px-gutter-lg py-gutter-xs rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
              <span className="font-label text-label-md">Play Now</span>
            </button>
          </div>
          <div className="col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt="Cyber Runner Cup" className="w-full aspect-square rounded-xl object-cover border border-dark-outline-variant" />
          </div>
        </div>
      </section>

      <AdBanner slot="play" />

      <Link href="/app/play/tap" className="rounded-2xl bg-dark-surface-container border border-brand-gold p-gutter-lg flex items-center gap-gutter-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/designer/aime-coin.png" alt="Tap and Earn" className="w-16 h-16 rounded-full object-cover border-2 border-brand-gold" />
        <div className="flex-1">
          <span className="font-label text-label-sm text-brand-lime">NEW · TAP &amp; EARN</span>
          <h2 className="font-headline text-headline-md">Tap the Coin</h2>
          <p className="font-body text-body-md text-dark-on-surface-variant">10 taps = 1 point · energy + daily caps · server verified</p>
        </div>
        <span className="material-symbols-outlined text-brand-gold text-[28px]">ads_click</span>
      </Link>

      <section className="flex items-center gap-gutter-sm overflow-x-auto pb-1">
        {CHIPS.map((c) => (
          <button key={c} type="button" aria-pressed={chip === c} onClick={() => setChip(c)}
            className={chip === c
              ? "shrink-0 px-gutter-lg py-gutter-sm rounded-full bg-dark-primary text-dark-on-primary"
              : "shrink-0 px-gutter-lg py-gutter-sm rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant"}>
            <span className="font-label text-label-md">{c}</span>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-gutter-md">
        {featured.map((g) => (
          <article key={g.id} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designer/aime-coin.png" alt={g.name} className="w-full aspect-square rounded-lg object-cover" />
            <div>
              <h3 className="font-title text-title-md">{g.name}</h3>
              <p className="font-label text-label-md text-dark-on-surface-variant tabular-nums">Best: {fmt(best(g.id))}</p>
            </div>
            <button type="button" onClick={() => (g.id === RUNNER ? setView("details") : play(g.id))}
              className="w-full py-gutter-xs rounded-full bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant">
              <span className="font-label text-label-md">Play · +{g.maxPointsPerSession} PTS</span>
            </button>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg">All Arcade Titles</h2>
          <span className="font-label text-label-md text-dark-on-surface-variant">Daily caps apply</span>
        </div>
        {scores.error && <DesignerNotice message={scores.error} />}
        <div className="grid grid-cols-3 gap-gutter-sm">
          {visible.map((g, i) => (
            <button key={g.id} type="button" onClick={() => (g.id === RUNNER ? setView("details") : play(g.id))}
              className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-sm flex flex-col gap-1 text-left">
              <span className={`material-symbols-outlined ${TILE_COLORS[i % TILE_COLORS.length]} text-[20px]`}>{TILE_ICONS[g.id] ?? "sports_esports"}</span>
              <span className="font-label text-label-md">{g.name}</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant tabular-nums">Best: {fmt(best(g.id))}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
