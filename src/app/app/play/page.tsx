"use client";
import { useState } from "react";
import { Card, Badge, postJson } from "@/components/ui";
import { GAME_CATALOG } from "@/lib/games";
import { GamePlayer, type GameResult } from "@/components/games/GamePlayer";
export default function Play() {
  const [active, setActive] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  async function start(gameId: string) {
    setMsg(""); setActive(gameId);
    const { json } = await postJson("/api/games/session", { gameId });
    if (json.ok) setSessionId(json.session?.id ?? json.session?.session_id ?? null);
    else { setSessionId(null); setMsg(json.message ?? "Server session unavailable — you can play, but points need the backend configured."); }
  }
  async function finish(r: GameResult) {
    if (!sessionId) { setMsg(`Score ${r.score}. Points not credited: no server session (backend not configured).`); return; }
    const { json } = await postJson("/api/games/submit", { gameId: r.gameId, score: r.score, durationMs: r.durationMs, sessionId });
    setMsg(json.ok ? `Score ${r.score} verified — +${json.points} points.` : json.message ?? "Score rejected by server validation.");
  }
  if (active) return <>
    <button onClick={() => setActive(null)} className="text-aime-blue">← All games</button>
    {msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    <GamePlayer gameId={active} onFinish={finish} />
  </>;
  return <>
    <h1 className="text-2xl font-black">Play</h1>
    <p className="text-sm text-white/60">15 skill games. Scores are validated on the server with per-game caps — client scores alone never mint unlimited points.</p>
    <div className="grid grid-cols-2 gap-3">{GAME_CATALOG.map((g) => <button key={g.id} onClick={() => start(g.id)} className="text-left">
      <Card><p className="font-bold">{g.name}</p><p className="text-xs text-white/60">{g.description}</p>
      <p className="mt-2"><Badge>up to {g.maxPointsPerSession} pts</Badge></p></Card></button>)}</div>
  </>;
}
