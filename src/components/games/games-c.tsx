"use client";

import { useEffect, useRef, useState } from "react";
import { EMOJI_POOL, LOGIC_POOL, TYPING_SENTENCES } from "./games-data";
import { QuizGame } from "./games-a";
import { Feedback, RoundDots, StatBar, ghostBtnCls, inputCls, primaryBtnCls } from "./shared";
import type { GameProps } from "./shared";
import { clamp, sample, shuffle } from "./utils";

/* ------------------------------------------------------------------ */
/* Speed Sort                                                          */
/* ------------------------------------------------------------------ */

export function SpeedSort({ onComplete }: GameProps) {
  const [numbers] = useState<number[]>(() =>
    shuffle(Array.from({ length: 16 }, (_, i) => i + 1)),
  );
  const [next, setNext] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [wrongFlash, setWrongFlash] = useState<number | null>(null);
  const startRef = useRef(Date.now());
  const doneRef = useRef(false);

  useEffect(() => {
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, []);

  function tap(n: number) {
    if (doneRef.current || n < next) return;
    if (n === next) {
      if (n === 16) {
        doneRef.current = true;
        const seconds = (Date.now() - startRef.current) / 1000;
        const score = Math.max(100, Math.round(1000 - seconds * 15 - mistakes * 50));
        onComplete(
          score,
          `Sorted 1–16 in ${seconds.toFixed(1)} seconds with ${mistakes} wrong ${mistakes === 1 ? "tap" : "taps"}.`,
        );
      } else {
        setNext(n + 1);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongFlash(n);
      setTimeout(() => setWrongFlash(null), 350);
    }
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Next number", value: String(Math.min(next, 16)) },
          { label: "Time", value: `${elapsed}s` },
          { label: "Wrong taps", value: String(mistakes) },
        ]}
      />
      <div className="mx-auto grid max-w-md grid-cols-4 gap-3">
        {numbers.map((n) => {
          const done = n < next;
          const cls = done
            ? "border-aime-emerald/50 bg-aime-emerald/10 text-aime-emerald"
            : wrongFlash === n
              ? "border-aime-rose bg-aime-rose/20 text-white"
              : "border-white/10 bg-obsidian-800 text-white hover:border-aime-violet/60";
          return (
            <button
              key={n}
              type="button"
              disabled={done}
              onClick={() => tap(n)}
              aria-label={`Number ${n}${done ? " (done)" : ""}`}
              className={`flex aspect-square min-h-[64px] items-center justify-center rounded-2xl border text-2xl font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-95 ${cls}`}
            >
              {done ? "✓" : n}
            </button>
          );
        })}
      </div>
      <Feedback>Tap 1, then 2, then 3… all the way to 16, as fast as you can.</Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Emoji Match                                                         */
/* ------------------------------------------------------------------ */

interface EmojiRound {
  tiles: string[];
  pair: string;
}

function makeEmojiRound(): EmojiRound {
  const picked = sample(EMOJI_POOL, 19);
  const pair = picked[0] as string;
  const tiles = shuffle([pair, pair, ...picked.slice(1)]);
  return { tiles, pair };
}

export function EmojiMatch({ onComplete }: GameProps) {
  const [rounds] = useState<EmojiRound[]>(() =>
    Array.from({ length: 5 }, () => makeEmojiRound()),
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [mistakesThisRound, setMistakesThisRound] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [roundSolved, setRoundSolved] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const round = rounds[index] as EmojiRound;

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  function tap(tileIndex: number) {
    if (locked || picked.includes(tileIndex)) return;
    const next = [...picked, tileIndex];
    setPicked(next);
    if (next.length < 2) return;
    const [a, b] = next as [number, number];
    if (round.tiles[a] === round.tiles[b]) {
      const gained = Math.max(50, 200 - mistakesThisRound * 25);
      const newScore = score + gained;
      setRoundSolved(true);
      setLocked(true);
      timerRef.current = setTimeout(() => {
        if (index + 1 >= rounds.length) {
          onComplete(
            newScore,
            `All 5 matching pairs found with ${totalMistakes} wrong ${totalMistakes === 1 ? "pick" : "picks"}.`,
          );
        } else {
          setScore(newScore);
          setIndex(index + 1);
          setPicked([]);
          setMistakesThisRound(0);
          setRoundSolved(false);
          setLocked(false);
        }
      }, 800);
    } else {
      setMistakesThisRound((m) => m + 1);
      setTotalMistakes((m) => m + 1);
      setLocked(true);
      timerRef.current = setTimeout(() => {
        setPicked([]);
        setLocked(false);
      }, 650);
    }
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Round", value: `${index + 1} / ${rounds.length}` },
          { label: "Score so far", value: String(score) },
          { label: "Wrong picks", value: String(totalMistakes) },
        ]}
      />
      <RoundDots total={rounds.length} current={index} />
      <div className="mx-auto grid max-w-md grid-cols-5 gap-2 sm:gap-3">
        {round.tiles.map((tile, i) => {
          const isPicked = picked.includes(i);
          const cls = isPicked
            ? roundSolved
              ? "border-aime-emerald bg-aime-emerald/15"
              : picked.length === 2
                ? "border-aime-rose bg-aime-rose/15"
                : "border-aime-gold bg-aime-gold/15"
            : "border-white/10 bg-obsidian-800 hover:border-aime-violet/60";
          return (
            <button
              key={i}
              type="button"
              onClick={() => tap(i)}
              aria-label={`Emoji tile ${i + 1}`}
              className={`flex aspect-square min-h-[52px] items-center justify-center rounded-2xl border text-2xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-95 sm:text-3xl ${cls}`}
            >
              {tile}
            </button>
          );
        })}
      </div>
      <Feedback good={roundSolved ? true : undefined}>
        {roundSolved
          ? "Pair found! 🎉"
          : picked.length === 1
            ? "Now tap the matching copy of that emoji."
            : "Two emojis in this grid are identical — find both."}
      </Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Logic Grid                                                          */
/* ------------------------------------------------------------------ */

export function LogicGrid({ onComplete }: GameProps) {
  return (
    <QuizGame
      pool={LOGIC_POOL}
      count={8}
      pointsEach={125}
      secondsPerQuestion={0}
      onComplete={onComplete}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Typing Rush                                                         */
/* ------------------------------------------------------------------ */

export function TypingRush({ onComplete }: GameProps) {
  const [sentence] = useState<string>(() => sample(TYPING_SENTENCES, 1)[0] as string);
  const [input, setInput] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const typed = input.slice(0, sentence.length);
  const correctChars = typed
    .split("")
    .filter((ch, i) => ch.toLowerCase() === (sentence[i] as string).toLowerCase()).length;
  const accuracy = typed.length === 0 ? 1 : correctChars / typed.length;
  const wpm =
    elapsed > 0 ? Math.round(correctChars / 5 / (elapsed / 60)) : 0;

  useEffect(() => {
    if (startRef.current === null) return;
    const id = setInterval(() => {
      if (startRef.current !== null) {
        setElapsed((Date.now() - startRef.current) / 1000);
      }
    }, 250);
    return () => clearInterval(id);
  }, [input.length > 0]);

  function finish(text: string) {
    if (doneRef.current) return;
    doneRef.current = true;
    const finalText = text.slice(0, sentence.length);
    const correct = finalText
      .split("")
      .filter((ch, i) => ch.toLowerCase() === (sentence[i] as string).toLowerCase()).length;
    const acc = finalText.length === 0 ? 0 : correct / finalText.length;
    const seconds = Math.max(
      1,
      startRef.current === null ? 1 : (Date.now() - startRef.current) / 1000,
    );
    const finalWpm = Math.round(correct / 5 / (seconds / 60));
    const score = clamp(Math.round(finalWpm * acc * 15), 0, 1000);
    onComplete(
      score,
      `${finalWpm} words per minute at ${Math.round(acc * 100)}% accuracy.`,
    );
  }

  function handleChange(value: string) {
    if (doneRef.current) return;
    if (startRef.current === null && value.length > 0) {
      startRef.current = Date.now();
    }
    setInput(value);
    if (value.length >= sentence.length) finish(value);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Progress", value: `${typed.length} / ${sentence.length}` },
          { label: "Speed", value: `${wpm} wpm` },
          { label: "Accuracy", value: `${Math.round(accuracy * 100)}%` },
        ]}
      />
      <p
        className="mb-5 rounded-2xl border border-white/10 bg-obsidian-950 px-5 py-4 text-xl leading-relaxed"
        aria-label={`Type this sentence: ${sentence}`}
      >
        {sentence.split("").map((ch, i) => {
          let cls = "text-white/45";
          if (i < typed.length) {
            cls =
              (typed[i] as string).toLowerCase() === ch.toLowerCase()
                ? "text-aime-emerald"
                : "rounded bg-aime-rose/30 text-white";
          } else if (i === typed.length) {
            cls = "text-white underline decoration-aime-gold decoration-2 underline-offset-4";
          }
          return (
            <span key={i} className={cls}>
              {ch}
            </span>
          );
        })}
      </p>
      <textarea
        value={input}
        onChange={(e) => handleChange(e.target.value)}
        onPaste={(e) => e.preventDefault()}
        rows={3}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Start typing here…"
        aria-label="Type the sentence here"
        className={`${inputCls} resize-none text-lg leading-relaxed`}
      />
      <div className="mt-4 flex justify-center">
        <button
          type="button"
          disabled={typed.length < 10}
          onClick={() => finish(input)}
          className={primaryBtnCls}
        >
          Finish
        </button>
      </div>
      <Feedback>The timer starts on your first keystroke. Accuracy counts as much as speed!</Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Maze Runner                                                         */
/* ------------------------------------------------------------------ */

const MAZE_COLS = 13;
const MAZE_ROWS = 11;

function generateMaze(): boolean[][] {
  // walls[row][col]; recursive-backtracker carves a perfect (solvable) maze.
  const walls: boolean[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => true),
  );
  const visited = new Set<string>(["1,1"]);
  (walls[1] as boolean[])[1] = false;
  const stack: [number, number][] = [[1, 1]];
  const dirs: [number, number][] = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1] as [number, number];
    const neighbours = shuffle(dirs)
      .map(([dx, dy]): [number, number] => [x + dx, y + dy])
      .filter(
        ([nx, ny]) =>
          nx > 0 &&
          ny > 0 &&
          nx < MAZE_COLS - 1 &&
          ny < MAZE_ROWS - 1 &&
          !visited.has(`${nx},${ny}`),
      );
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny] = neighbours[0] as [number, number];
    (walls[(y + ny) / 2] as boolean[])[(x + nx) / 2] = false;
    (walls[ny] as boolean[])[nx] = false;
    visited.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  return walls;
}

export function MazeRunner({ onComplete }: GameProps) {
  const [walls] = useState<boolean[][]>(() => generateMaze());
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 1, y: 1 });
  const [steps, setSteps] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [bumped, setBumped] = useState(false);
  const posRef = useRef(pos);
  const stepsRef = useRef(0);
  const startRef = useRef(Date.now());
  const doneRef = useRef(false);
  const exit = { x: MAZE_COLS - 2, y: MAZE_ROWS - 2 };

  useEffect(() => {
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, []);

  function move(dx: number, dy: number) {
    if (doneRef.current) return;
    const nx = posRef.current.x + dx;
    const ny = posRef.current.y + dy;
    if (nx < 0 || ny < 0 || nx >= MAZE_COLS || ny >= MAZE_ROWS || walls[ny]?.[nx]) {
      setBumped(true);
      setTimeout(() => setBumped(false), 300);
      return;
    }
    posRef.current = { x: nx, y: ny };
    stepsRef.current += 1;
    setPos(posRef.current);
    setSteps(stepsRef.current);
    if (nx === exit.x && ny === exit.y) {
      doneRef.current = true;
      const seconds = (Date.now() - startRef.current) / 1000;
      const score = Math.max(
        100,
        Math.round(1000 - stepsRef.current * 4 - seconds * 5),
      );
      onComplete(
        score,
        `Reached the flag in ${stepsRef.current} steps and ${seconds.toFixed(1)} seconds.`,
      );
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      const moves: Record<string, [number, number]> = {
        arrowup: [0, -1],
        w: [0, -1],
        arrowdown: [0, 1],
        s: [0, 1],
        arrowleft: [-1, 0],
        a: [-1, 0],
        arrowright: [1, 0],
        d: [1, 0],
      };
      const delta = moves[key];
      if (delta) {
        event.preventDefault();
        move(delta[0], delta[1]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // `move` only reads refs + the stable maze, so one listener is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walls]);

  const padBtn = `${ghostBtnCls} flex min-h-[56px] items-center justify-center text-xl`;

  return (
    <div>
      <StatBar
        items={[
          { label: "Steps", value: String(steps) },
          { label: "Time", value: `${elapsed}s` },
        ]}
      />
      <div
        role="img"
        aria-label="Maze. Use arrow keys, WASD, or the buttons below to reach the flag."
        className={`mx-auto grid max-w-md gap-[2px] rounded-3xl border border-white/10 bg-obsidian-950 p-2 transition ${
          bumped ? "border-aime-rose/60" : ""
        }`}
        style={{ gridTemplateColumns: `repeat(${MAZE_COLS}, minmax(0, 1fr))` }}
      >
        {walls.map((row, y) =>
          row.map((isWall, x) => {
            const isPlayer = pos.x === x && pos.y === y;
            const isExit = exit.x === x && exit.y === y;
            return (
              <div
                key={`${x}-${y}`}
                className={`flex aspect-square items-center justify-center rounded-[3px] text-[11px] leading-none sm:text-base ${
                  isWall ? "bg-obsidian-600" : "bg-obsidian-850"
                } ${isPlayer ? "bg-aime-violet/40" : ""}`}
              >
                {isPlayer ? "🏃" : isExit ? "🏁" : ""}
              </div>
            );
          }),
        )}
      </div>
      <div className="mx-auto mt-5 grid w-48 grid-cols-3 gap-2">
        <span />
        <button type="button" aria-label="Move up" onClick={() => move(0, -1)} className={padBtn}>
          ↑
        </button>
        <span />
        <button type="button" aria-label="Move left" onClick={() => move(-1, 0)} className={padBtn}>
          ←
        </button>
        <button type="button" aria-label="Move down" onClick={() => move(0, 1)} className={padBtn}>
          ↓
        </button>
        <button type="button" aria-label="Move right" onClick={() => move(1, 0)} className={padBtn}>
          →
        </button>
      </div>
      <Feedback>Arrow keys / WASD work too. Reach the 🏁 flag!</Feedback>
    </div>
  );
}
