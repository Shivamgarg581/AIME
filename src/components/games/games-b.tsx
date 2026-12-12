"use client";

import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { STROOP_COLORS } from "./games-data";
import type { StroopColor } from "./games-data";
import { Feedback, RoundDots, StatBar, choiceCls } from "./shared";
import type { GameProps } from "./shared";
import { randInt, sample, shuffle } from "./utils";

/* ------------------------------------------------------------------ */
/* Color Clash (Stroop test)                                           */
/* ------------------------------------------------------------------ */

interface StroopRound {
  word: StroopColor;
  ink: StroopColor;
  options: StroopColor[];
}

function makeStroopRound(): StroopRound {
  const [ink, word] = sample(STROOP_COLORS, 2) as [StroopColor, StroopColor];
  const others = sample(
    STROOP_COLORS.filter((c) => c.name !== ink.name),
    3,
  );
  return { word, ink, options: shuffle([ink, ...others]) };
}

export function ColorClash({ onComplete }: GameProps) {
  const [rounds] = useState<StroopRound[]>(() =>
    Array.from({ length: 15 }, () => makeStroopRound()),
  );
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const doneRef = useRef(false);
  const round = rounds[index] as StroopRound;

  useEffect(() => {
    if (selected === null) return;
    const id = setTimeout(() => {
      if (index + 1 >= rounds.length) {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete(
            Math.round((correct / rounds.length) * 1000),
            `${correct} of ${rounds.length} ink colours identified correctly.`,
          );
        }
      } else {
        setIndex(index + 1);
        setSelected(null);
      }
    }, 750);
    return () => clearTimeout(id);
  }, [selected, index, correct, rounds.length, onComplete]);

  function choose(color: StroopColor) {
    if (selected !== null) return;
    setSelected(color.name);
    if (color.name === round.ink.name) setCorrect((c) => c + 1);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Round", value: `${index + 1} / ${rounds.length}` },
          { label: "Correct", value: String(correct) },
        ]}
      />
      <RoundDots total={rounds.length} current={index} />
      <p className="mb-1 text-center text-sm text-white/60">
        Tap the <strong className="text-white">ink colour</strong>, not the word:
      </p>
      <p
        className="mb-6 text-center text-6xl font-extrabold uppercase tracking-wide"
        style={{ color: round.ink.hex }}
      >
        {round.word.name}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {round.options.map((color) => {
          const stateCls =
            selected === null
              ? ""
              : color.name === round.ink.name
                ? "border-aime-emerald bg-aime-emerald/15"
                : color.name === selected
                  ? "border-aime-rose bg-aime-rose/15"
                  : "opacity-50";
          return (
            <button
              key={color.name}
              type="button"
              disabled={selected !== null}
              onClick={() => choose(color)}
              className={`${choiceCls} flex items-center justify-center gap-2.5 text-center font-semibold ${stateCls}`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-5 w-5 rounded-full border border-white/30"
                style={{ backgroundColor: color.hex }}
              />
              {color.name}
            </button>
          );
        })}
      </div>
      <Feedback good={selected === null ? undefined : selected === round.ink.name}>
        {selected === null
          ? "Ignore what the word says!"
          : selected === round.ink.name
            ? "Correct! 🎉"
            : `The ink was ${round.ink.name}.`}
      </Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tap Targets                                                         */
/* ------------------------------------------------------------------ */

interface TargetPos {
  x: number;
  y: number;
  size: number;
}

function randomTarget(hits: number): TargetPos {
  return {
    x: randInt(10, 90),
    y: randInt(12, 88),
    size: Math.max(38, 68 - hits * 1.5),
  };
}

export function TapTargets({ onComplete }: GameProps) {
  const [target, setTarget] = useState<TargetPos>(() => randomTarget(0));
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const hitsRef = useRef(0);
  const missesRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const endAt = Date.now() + 20_000;
    const id = setInterval(() => {
      const remaining = endAt - Date.now();
      setTimeLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0 && !doneRef.current) {
        doneRef.current = true;
        clearInterval(id);
        const h = hitsRef.current;
        const m = missesRef.current;
        const accuracy = h + m === 0 ? 0 : Math.round((h / (h + m)) * 100);
        onComplete(h * 40, `${h} targets hit, ${m} misses (${accuracy}% accuracy) in 20 seconds.`);
      }
    }, 100);
    return () => clearInterval(id);
  }, [onComplete]);

  function hitTarget(event: MouseEvent) {
    event.stopPropagation();
    if (doneRef.current) return;
    hitsRef.current += 1;
    setHits(hitsRef.current);
    setTarget(randomTarget(hitsRef.current));
  }

  function miss() {
    if (doneRef.current) return;
    missesRef.current += 1;
    setMisses(missesRef.current);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Time", value: `${timeLeft}s` },
          { label: "Hits", value: String(hits) },
          { label: "Misses", value: String(misses) },
        ]}
      />
      <div
        role="presentation"
        onClick={miss}
        className="relative h-[340px] w-full touch-manipulation overflow-hidden rounded-3xl border border-white/10 bg-obsidian-950"
      >
        <button
          type="button"
          onClick={hitTarget}
          aria-label="Target — tap it!"
          className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-aime-violet bg-aime-violet/30 text-2xl shadow-glow transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-90"
          style={{
            left: `${target.x}%`,
            top: `${target.y}%`,
            width: target.size,
            height: target.size,
          }}
        >
          🎯
        </button>
      </div>
      <Feedback>Tap the target as fast as you can — it shrinks with every hit!</Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Math Sprint                                                         */
/* ------------------------------------------------------------------ */

interface MathQuestion {
  text: string;
  answer: number;
  options: number[];
}

function makeMathQuestion(level: number): MathQuestion {
  const ops = ["+", "-", "×", "÷"] as const;
  const op = ops[randInt(0, level < 3 ? 1 : 3)] as (typeof ops)[number];
  let text = "";
  let answer = 0;
  if (op === "+") {
    const a = randInt(6, 40 + level * 6);
    const b = randInt(6, 40 + level * 6);
    text = `${a} + ${b}`;
    answer = a + b;
  } else if (op === "-") {
    const a = randInt(15, 60 + level * 6);
    const b = randInt(4, a - 1);
    text = `${a} − ${b}`;
    answer = a - b;
  } else if (op === "×") {
    const a = randInt(3, 9 + Math.min(6, level));
    const b = randInt(3, 9);
    text = `${a} × ${b}`;
    answer = a * b;
  } else {
    const b = randInt(3, 12);
    const q = randInt(3, 12);
    text = `${b * q} ÷ ${b}`;
    answer = q;
  }
  const options = new Set<number>([answer]);
  for (const off of shuffle([1, -1, 2, -2, 3, -3, 5, -5, 10, -10])) {
    if (options.size >= 4) break;
    if (answer + off >= 0) options.add(answer + off);
  }
  return { text, answer, options: shuffle([...options]) };
}

export function MathSprint({ onComplete }: GameProps) {
  const [question, setQuestion] = useState<MathQuestion>(() => makeMathQuestion(0));
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);
  const [lastRight, setLastRight] = useState<boolean | null>(null);
  const correctRef = useRef(0);
  const wrongRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const endAt = Date.now() + 45_000;
    const id = setInterval(() => {
      const remaining = endAt - Date.now();
      setTimeLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0 && !doneRef.current) {
        doneRef.current = true;
        clearInterval(id);
        onComplete(
          Math.max(0, correctRef.current * 80 - wrongRef.current * 20),
          `${correctRef.current} correct and ${wrongRef.current} wrong in 45 seconds.`,
        );
      }
    }, 100);
    return () => clearInterval(id);
  }, [onComplete]);

  function choose(option: number) {
    if (doneRef.current) return;
    if (option === question.answer) {
      correctRef.current += 1;
      setCorrect(correctRef.current);
      setLastRight(true);
    } else {
      wrongRef.current += 1;
      setWrong(wrongRef.current);
      setLastRight(false);
    }
    setQuestion(makeMathQuestion(correctRef.current));
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Time", value: `${timeLeft}s` },
          { label: "Correct", value: String(correct) },
          { label: "Wrong", value: String(wrong) },
          { label: "Score", value: String(Math.max(0, correct * 80 - wrong * 20)) },
        ]}
      />
      <p className="mb-6 text-center text-5xl font-extrabold text-white">
        {question.text} <span className="text-aime-gold">= ?</span>
      </p>
      <div className="grid grid-cols-2 gap-3">
        {question.options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => choose(option)}
            className={`${choiceCls} min-h-[64px] text-center text-2xl font-bold`}
          >
            {option}
          </button>
        ))}
      </div>
      <Feedback good={lastRight ?? undefined}>
        {lastRight === null
          ? "Tap the correct answer — speed matters!"
          : lastRight
            ? "Correct! Keep going 🚀"
            : "Wrong — next one, you have got this."}
      </Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pattern Memory                                                      */
/* ------------------------------------------------------------------ */

const PADS = [
  { name: "Violet circle", symbol: "●", hex: "#7c5cff" },
  { name: "Blue triangle", symbol: "▲", hex: "#38b6ff" },
  { name: "Green square", symbol: "■", hex: "#2ee6a8" },
  { name: "Gold diamond", symbol: "◆", hex: "#ffc24d" },
] as const;

type PatternPhase = "watching" | "input" | "between";

export function PatternMemory({ onComplete }: GameProps) {
  const [sequence, setSequence] = useState<number[]>([]);
  const [phase, setPhase] = useState<PatternPhase>("watching");
  const [activePad, setActivePad] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);
  const [lives, setLives] = useState(3);
  const [completed, setCompleted] = useState(0);
  const [message, setMessage] = useState("Watch the sequence…");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doneRef = useRef(false);

  function later(fn: () => void, ms: number) {
    timersRef.current.push(setTimeout(fn, ms));
  }

  function playSequence(seq: number[]) {
    setPhase("watching");
    setInputIndex(0);
    setMessage("Watch the sequence…");
    seq.forEach((pad, i) => {
      later(() => setActivePad(pad), 500 + i * 650);
      later(() => setActivePad(null), 500 + i * 650 + 420);
    });
    later(() => {
      setPhase("input");
      setMessage(`Your turn — repeat ${seq.length} steps.`);
    }, 500 + seq.length * 650);
  }

  function startRound(length: number) {
    const seq = Array.from({ length }, () => randInt(0, 3));
    setSequence(seq);
    playSequence(seq);
  }

  // Kick off the first round on mount; clear all timers on unmount.
  useEffect(() => {
    startRound(3);
    const timers = timersRef.current;
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finish(finalCompleted: number, finalLives: number, detail: string) {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete(finalCompleted * 140 + finalLives * 50, detail);
  }

  function tapPad(pad: number) {
    if (phase !== "input" || doneRef.current) return;
    setActivePad(pad);
    later(() => setActivePad(null), 220);

    if (pad === sequence[inputIndex]) {
      if (inputIndex + 1 >= sequence.length) {
        const newCompleted = completed + 1;
        setCompleted(newCompleted);
        if (sequence.length >= 8) {
          finish(newCompleted, lives, `You repeated the full 8-step sequence with ${lives} ${lives === 1 ? "life" : "lives"} left!`);
        } else {
          setPhase("between");
          setMessage(`Round complete! Next sequence has ${sequence.length + 1} steps…`);
          later(() => startRound(sequence.length + 1), 1100);
        }
      } else {
        setInputIndex(inputIndex + 1);
      }
    } else {
      const newLives = lives - 1;
      setLives(newLives);
      if (newLives <= 0) {
        finish(completed, 0, `Out of lives at a ${sequence.length}-step sequence. You completed ${completed} rounds.`);
      } else {
        setPhase("between");
        setMessage(`Wrong pad — ${newLives} ${newLives === 1 ? "life" : "lives"} left. Watch it again…`);
        later(() => playSequence(sequence), 1200);
      }
    }
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Sequence length", value: String(sequence.length || 3) },
          { label: "Rounds done", value: `${completed} / 6` },
          { label: "Lives", value: "❤️".repeat(lives) + "🖤".repeat(3 - lives) },
          ...(phase === "input"
            ? [{ label: "Progress", value: `${inputIndex} / ${sequence.length}` }]
            : []),
        ]}
      />
      <div className="mx-auto grid max-w-sm grid-cols-2 gap-3">
        {PADS.map((pad, i) => (
          <button
            key={pad.name}
            type="button"
            onClick={() => tapPad(i)}
            aria-label={pad.name}
            aria-disabled={phase !== "input"}
            className={`flex aspect-square min-h-[110px] items-center justify-center rounded-3xl border-2 text-5xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue ${
              activePad === i ? "scale-95 brightness-150" : "active:scale-95"
            } ${phase === "input" ? "cursor-pointer" : "cursor-default"}`}
            style={{
              color: pad.hex,
              borderColor: activePad === i ? pad.hex : "rgba(255,255,255,0.12)",
              backgroundColor: activePad === i ? `${pad.hex}44` : "#12162a",
            }}
          >
            {pad.symbol}
          </button>
        ))}
      </div>
      <Feedback good={phase === "input" ? true : undefined}>{message}</Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Odd One Out                                                         */
/* ------------------------------------------------------------------ */

const ODD_PAIRS: [string, string][] = [
  ["😀", "😃"],
  ["🍎", "🍏"],
  ["⭐", "🌟"],
  ["🐶", "🐺"],
  ["🔴", "🟠"],
  ["🌙", "🌛"],
  ["🍓", "🍒"],
  ["🚗", "🚙"],
  ["🎈", "🎐"],
  ["🐢", "🐸"],
  ["🍋", "🍌"],
  ["⚽", "🏐"],
  ["🌻", "🌼"],
  ["🦋", "🐝"],
];

interface OddRound {
  tiles: string[];
  oddIndex: number;
}

function makeOddRound(): OddRound {
  const pair = ODD_PAIRS[randInt(0, ODD_PAIRS.length - 1)] as [string, string];
  const [base, odd] = Math.random() < 0.5 ? pair : [pair[1], pair[0]];
  const oddIndex = randInt(0, 8);
  const tiles = Array.from({ length: 9 }, (_, i) => (i === oddIndex ? odd : base));
  return { tiles, oddIndex };
}

export function OddOneOut({ onComplete }: GameProps) {
  const [rounds] = useState<OddRound[]>(() => Array.from({ length: 10 }, () => makeOddRound()));
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const doneRef = useRef(false);
  const round = rounds[index] as OddRound;

  useEffect(() => {
    if (selected === null) return;
    const id = setTimeout(() => {
      if (index + 1 >= rounds.length) {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete(correct * 100, `You found the odd one in ${correct} of ${rounds.length} rounds.`);
        }
      } else {
        setIndex(index + 1);
        setSelected(null);
      }
    }, 800);
    return () => clearTimeout(id);
  }, [selected, index, correct, rounds.length, onComplete]);

  function choose(tileIndex: number) {
    if (selected !== null) return;
    setSelected(tileIndex);
    if (tileIndex === round.oddIndex) setCorrect((c) => c + 1);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Round", value: `${index + 1} / ${rounds.length}` },
          { label: "Found", value: String(correct) },
        ]}
      />
      <RoundDots total={rounds.length} current={index} />
      <div className="mx-auto grid max-w-sm grid-cols-3 gap-3">
        {round.tiles.map((tile, i) => {
          const stateCls =
            selected === null
              ? "border-white/10 bg-obsidian-800 hover:border-aime-violet/60"
              : i === round.oddIndex
                ? "border-aime-emerald bg-aime-emerald/15"
                : i === selected
                  ? "border-aime-rose bg-aime-rose/15"
                  : "border-white/10 bg-obsidian-800 opacity-50";
          return (
            <button
              key={i}
              type="button"
              disabled={selected !== null}
              onClick={() => choose(i)}
              aria-label={`Tile ${i + 1}`}
              className={`flex aspect-square min-h-[72px] items-center justify-center rounded-2xl border text-4xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-95 ${stateCls}`}
            >
              {tile}
            </button>
          );
        })}
      </div>
      <Feedback good={selected === null ? undefined : selected === round.oddIndex}>
        {selected === null
          ? "One of these is different — tap it!"
          : selected === round.oddIndex
            ? "Found it! 🎉"
            : "That one matched the rest — the odd one is highlighted."}
      </Feedback>
    </div>
  );
}
