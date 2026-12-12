"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MEMORY_SYMBOLS, TRIVIA_POOL, WORD_POOL } from "./games-data";
import type { QuizQuestion } from "./games-data";
import { Feedback, RoundDots, StatBar, choiceCls, ghostBtnCls, inputCls, primaryBtnCls } from "./shared";
import type { GameProps } from "./shared";
import { clamp, randInt, sample, shuffle } from "./utils";

/* ------------------------------------------------------------------ */
/* Memory Match                                                        */
/* ------------------------------------------------------------------ */

interface MemoryCard {
  id: number;
  symbol: string;
}

export function MemoryMatch({ onComplete }: GameProps) {
  const [cards] = useState<MemoryCard[]>(() =>
    shuffle(sample(MEMORY_SYMBOLS, 6).flatMap((s) => [s, s])).map((symbol, id) => ({ id, symbol })),
  );
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  function tap(card: MemoryCard) {
    if (locked || flipped.includes(card.id) || matched.includes(card.id)) return;
    const next = [...flipped, card.id];
    setFlipped(next);
    if (next.length < 2) return;
    const newMoves = moves + 1;
    setMoves(newMoves);
    const first = cards[next[0] as number] as MemoryCard;
    if (first.symbol === card.symbol) {
      const newMatched = [...matched, ...next];
      setMatched(newMatched);
      setFlipped([]);
      if (newMatched.length === cards.length) {
        const score = Math.max(100, 1000 - (newMoves - 6) * 50);
        timerRef.current = setTimeout(
          () => onComplete(score, `All 6 pairs found in ${newMoves} moves.`),
          600,
        );
      }
    } else {
      setLocked(true);
      timerRef.current = setTimeout(() => {
        setFlipped([]);
        setLocked(false);
      }, 750);
    }
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Pairs", value: `${matched.length / 2} / 6` },
          { label: "Moves", value: String(moves) },
        ]}
      />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {cards.map((card) => {
          const faceUp = flipped.includes(card.id) || matched.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => tap(card)}
              aria-label={faceUp ? `Card ${card.symbol}` : "Face-down card"}
              className={`flex aspect-[3/4] min-h-[72px] items-center justify-center rounded-2xl border text-4xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-95 ${
                matched.includes(card.id)
                  ? "border-aime-emerald/60 bg-aime-emerald/10"
                  : faceUp
                    ? "border-aime-violet/70 bg-obsidian-700"
                    : "border-white/10 bg-obsidian-800 hover:border-aime-violet/60"
              }`}
            >
              {faceUp ? card.symbol : <span className="text-2xl text-aime-violet">✦</span>}
            </button>
          );
        })}
      </div>
      <Feedback>Flip two cards at a time and remember where each symbol is.</Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reaction Rush                                                       */
/* ------------------------------------------------------------------ */

type ReactionStatus = "idle" | "waiting" | "ready" | "early";

export function ReactionRush({ onComplete }: GameProps) {
  const [status, setStatus] = useState<ReactionStatus>("idle");
  const [times, setTimes] = useState<number[]>([]);
  const [message, setMessage] = useState("Tap the pad to start round 1.");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyAtRef = useRef(0);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  function startRound() {
    setStatus("waiting");
    setMessage("Wait for green…");
    timerRef.current = setTimeout(() => {
      readyAtRef.current = performance.now();
      setStatus("ready");
      setMessage("TAP!");
    }, randInt(1200, 3500));
  }

  function tapPad() {
    if (status === "idle" || status === "early") {
      startRound();
      return;
    }
    if (status === "waiting") {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus("early");
      setMessage("Too soon! Tap the pad to retry this round.");
      return;
    }
    // status === "ready"
    const ms = Math.round(performance.now() - readyAtRef.current);
    const next = [...times, ms];
    setTimes(next);
    if (next.length >= 5) {
      const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
      const score = clamp(Math.round(1000 - (avg - 150) * 1.5), 50, 1000);
      setStatus("idle");
      onComplete(score, `Average reaction time ${avg} ms over 5 rounds (best ${Math.min(...next)} ms).`);
    } else {
      setStatus("idle");
      setMessage(`${ms} ms! Tap the pad for round ${next.length + 1} of 5.`);
    }
  }

  const padCls =
    status === "ready"
      ? "border-aime-emerald bg-aime-emerald/25 text-white"
      : status === "waiting"
        ? "border-aime-rose/70 bg-aime-rose/15 text-white"
        : status === "early"
          ? "border-aime-gold/70 bg-aime-gold/10 text-white"
          : "border-aime-violet/60 bg-obsidian-800 text-white hover:bg-obsidian-700";

  return (
    <div>
      <StatBar
        items={[
          { label: "Round", value: `${Math.min(times.length + 1, 5)} / 5` },
          {
            label: "Average",
            value: times.length
              ? `${Math.round(times.reduce((a, b) => a + b, 0) / times.length)} ms`
              : "—",
          },
        ]}
      />
      <RoundDots total={5} current={times.length} />
      <button
        type="button"
        onClick={tapPad}
        aria-label="Reaction pad"
        className={`flex min-h-[260px] w-full items-center justify-center rounded-3xl border-2 px-6 text-center text-2xl font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-aime-blue active:scale-[0.99] ${padCls}`}
      >
        {message}
      </button>
      {times.length > 0 && (
        <Feedback>Your times: {times.map((t) => `${t} ms`).join(" · ")}</Feedback>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared quiz engine (Trivia Blitz + Logic Grid)                      */
/* ------------------------------------------------------------------ */

export function QuizGame({
  pool,
  count,
  pointsEach,
  secondsPerQuestion,
  onComplete,
}: {
  pool: QuizQuestion[];
  count: number;
  pointsEach: number;
  secondsPerQuestion: number;
  onComplete: GameProps["onComplete"];
}) {
  const [questions] = useState<QuizQuestion[]>(() =>
    sample(pool, count).map((q) => ({ ...q, options: shuffle(q.options) })),
  );
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(secondsPerQuestion);
  const doneRef = useRef(false);

  const question = questions[index] as QuizQuestion;

  // Per-question countdown (disabled when secondsPerQuestion is 0).
  useEffect(() => {
    if (secondsPerQuestion <= 0 || selected !== null) return;
    const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [secondsPerQuestion, selected, index]);

  useEffect(() => {
    if (secondsPerQuestion > 0 && timeLeft === 0 && selected === null) {
      setSelected(""); // timeout counts as a wrong answer
    }
  }, [secondsPerQuestion, timeLeft, selected]);

  // Advance shortly after an answer is locked in, so feedback is visible.
  useEffect(() => {
    if (selected === null) return;
    const id = setTimeout(() => {
      if (index + 1 >= questions.length) {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete(
            correct * pointsEach,
            `${correct} of ${questions.length} answered correctly.`,
          );
        }
      } else {
        setIndex(index + 1);
        setSelected(null);
        setTimeLeft(secondsPerQuestion);
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [selected, index, correct, questions.length, pointsEach, secondsPerQuestion, onComplete]);

  function choose(option: string) {
    if (selected !== null) return;
    setSelected(option);
    if (option === question.answer) setCorrect((c) => c + 1);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Question", value: `${index + 1} / ${questions.length}` },
          { label: "Correct", value: String(correct) },
          ...(secondsPerQuestion > 0
            ? [{ label: "Time", value: `${timeLeft}s` }]
            : []),
        ]}
      />
      <RoundDots total={questions.length} current={index} />
      <p className="mb-5 text-center text-xl font-semibold leading-snug text-white">
        {question.question}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {question.options.map((option) => {
          const isAnswer = option === question.answer;
          const isPicked = option === selected;
          const cls =
            selected === null
              ? choiceCls
              : isAnswer
                ? "min-h-[52px] rounded-2xl border border-aime-emerald bg-aime-emerald/15 px-4 py-3 text-left text-base font-semibold text-white"
                : isPicked
                  ? "min-h-[52px] rounded-2xl border border-aime-rose bg-aime-rose/15 px-4 py-3 text-left text-base font-semibold text-white"
                  : `${choiceCls} opacity-50`;
          return (
            <button
              key={option}
              type="button"
              disabled={selected !== null}
              onClick={() => choose(option)}
              className={cls}
            >
              {option}
            </button>
          );
        })}
      </div>
      <Feedback good={selected === null ? undefined : selected === question.answer}>
        {selected === null
          ? "Tap an answer."
          : selected === ""
            ? `Time's up! The answer was ${question.answer}.`
            : selected === question.answer
              ? "Correct! 🎉"
              : `Not quite — the answer was ${question.answer}.`}
      </Feedback>
    </div>
  );
}

export function TriviaBlitz({ onComplete }: GameProps) {
  return (
    <QuizGame
      pool={TRIVIA_POOL}
      count={10}
      pointsEach={100}
      secondsPerQuestion={20}
      onComplete={onComplete}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Number Sequence                                                     */
/* ------------------------------------------------------------------ */

interface SequenceQuestion {
  sequence: number[];
  answer: number;
  options: number[];
}

function makeSequence(kind: number): SequenceQuestion {
  let sequence: number[] = [];
  let answer = 0;
  switch (kind % 8) {
    case 0: { // arithmetic
      const start = randInt(2, 20);
      const diff = randInt(2, 9);
      sequence = Array.from({ length: 5 }, (_, i) => start + i * diff);
      answer = start + 5 * diff;
      break;
    }
    case 1: { // decreasing arithmetic
      const start = randInt(60, 99);
      const diff = randInt(3, 9);
      sequence = Array.from({ length: 5 }, (_, i) => start - i * diff);
      answer = start - 5 * diff;
      break;
    }
    case 2: { // geometric
      const start = randInt(1, 5);
      const ratio = randInt(2, 3);
      sequence = Array.from({ length: 5 }, (_, i) => start * ratio ** i);
      answer = start * ratio ** 5;
      break;
    }
    case 3: { // squares + offset
      const offset = randInt(0, 5);
      const startN = randInt(1, 4);
      sequence = Array.from({ length: 5 }, (_, i) => (startN + i) ** 2 + offset);
      answer = (startN + 5) ** 2 + offset;
      break;
    }
    case 4: { // fibonacci-like
      let a = randInt(1, 6);
      let b = randInt(2, 8);
      sequence = [a, b];
      for (let i = 0; i < 3; i++) {
        const c = a + b;
        sequence.push(c);
        a = b;
        b = c;
      }
      answer = a + b;
      break;
    }
    case 5: { // multiply then add
      const mult = 2;
      const add = randInt(1, 5);
      let value = randInt(1, 6);
      sequence = [value];
      for (let i = 0; i < 4; i++) {
        value = value * mult + add;
        sequence.push(value);
      }
      answer = value * mult + add;
      break;
    }
    case 6: { // alternating +a / -b
      const up = randInt(6, 12);
      const down = randInt(2, 5);
      let value = randInt(5, 20);
      sequence = [value];
      for (let i = 0; i < 4; i++) {
        value += i % 2 === 0 ? up : -down;
        sequence.push(value);
      }
      answer = value + up; // next step (i = 4) is an "up" step
      break;
    }
    default: { // triangular numbers + offset
      const offset = randInt(0, 4);
      const startN = randInt(1, 3);
      const tri = (n: number) => (n * (n + 1)) / 2 + offset;
      sequence = Array.from({ length: 5 }, (_, i) => tri(startN + i));
      answer = tri(startN + 5);
      break;
    }
  }
  const options = new Set<number>([answer]);
  const offsets = shuffle([1, -1, 2, -2, 3, -3, 5, -5, 10, -10]);
  for (const off of offsets) {
    if (options.size >= 4) break;
    if (answer + off > 0) options.add(answer + off);
  }
  return { sequence, answer, options: shuffle([...options]) };
}

export function NumberSequence({ onComplete }: GameProps) {
  const [questions] = useState<SequenceQuestion[]>(() =>
    shuffle([0, 1, 2, 3, 4, 5, 6, 7]).map((kind) => makeSequence(kind)),
  );
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const doneRef = useRef(false);
  const question = questions[index] as SequenceQuestion;

  useEffect(() => {
    if (selected === null) return;
    const id = setTimeout(() => {
      if (index + 1 >= questions.length) {
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete(correct * 125, `${correct} of ${questions.length} sequences solved.`);
        }
      } else {
        setIndex(index + 1);
        setSelected(null);
      }
    }, 900);
    return () => clearTimeout(id);
  }, [selected, index, correct, questions.length, onComplete]);

  function choose(option: number) {
    if (selected !== null) return;
    setSelected(option);
    if (option === question.answer) setCorrect((c) => c + 1);
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Sequence", value: `${index + 1} / ${questions.length}` },
          { label: "Correct", value: String(correct) },
        ]}
      />
      <RoundDots total={questions.length} current={index} />
      <p className="mb-6 text-center text-3xl font-bold tracking-wide text-white">
        {question.sequence.join(", ")}
        <span className="text-aime-gold">, ?</span>
      </p>
      <div className="grid grid-cols-2 gap-3">
        {question.options.map((option) => {
          const cls =
            selected === null
              ? `${choiceCls} text-center text-xl font-bold`
              : option === question.answer
                ? "min-h-[56px] rounded-2xl border border-aime-emerald bg-aime-emerald/15 px-4 py-3 text-center text-xl font-bold text-white"
                : option === selected
                  ? "min-h-[56px] rounded-2xl border border-aime-rose bg-aime-rose/15 px-4 py-3 text-center text-xl font-bold text-white"
                  : `${choiceCls} text-center text-xl font-bold opacity-50`;
          return (
            <button
              key={option}
              type="button"
              disabled={selected !== null}
              onClick={() => choose(option)}
              className={cls}
            >
              {option}
            </button>
          );
        })}
      </div>
      <Feedback good={selected === null ? undefined : selected === question.answer}>
        {selected === null
          ? "What number comes next?"
          : selected === question.answer
            ? "Correct! 🎉"
            : `The next number was ${question.answer}.`}
      </Feedback>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Word Scramble                                                       */
/* ------------------------------------------------------------------ */

interface ScrambleRound {
  word: string;
  hint: string;
  scrambled: string;
}

function scrambleWord(word: string): string {
  let result = word;
  for (let attempt = 0; attempt < 20 && result === word; attempt++) {
    result = shuffle(word.split("")).join("");
  }
  return result;
}

export function WordScramble({ onComplete }: GameProps) {
  const [rounds] = useState<ScrambleRound[]>(() =>
    sample(WORD_POOL, 8).map((w) => ({ ...w, scrambled: scrambleWord(w.word) })),
  );
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [feedback, setFeedback] = useState("Type the unscrambled word.");
  const round = rounds[index] as ScrambleRound;

  function advance(gained: number, wasSolved: boolean) {
    const newScore = score + gained;
    const newSolved = solved + (wasSolved ? 1 : 0);
    if (index + 1 >= rounds.length) {
      onComplete(newScore, `You unscrambled ${newSolved} of ${rounds.length} words.`);
      return;
    }
    setScore(newScore);
    setSolved(newSolved);
    setIndex(index + 1);
    setInput("");
    setWrong(0);
    setHintUsed(false);
    setFeedback("Type the unscrambled word.");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const guess = input.trim().toUpperCase();
    if (!guess) return;
    if (guess === round.word) {
      const gained = Math.max(25, 125 - wrong * 20 - (hintUsed ? 30 : 0));
      advance(gained, true);
    } else {
      setWrong((w) => w + 1);
      setFeedback(`"${guess}" is not it — try again.`);
      setInput("");
    }
  }

  return (
    <div>
      <StatBar
        items={[
          { label: "Word", value: `${index + 1} / ${rounds.length}` },
          { label: "Score so far", value: String(score) },
          { label: "Wrong guesses", value: String(wrong) },
        ]}
      />
      <RoundDots total={rounds.length} current={index} />
      <p
        className="mb-2 text-center text-4xl font-extrabold tracking-[0.3em] text-aime-blue"
        aria-label={`Scrambled letters: ${round.scrambled.split("").join(" ")}`}
      >
        {round.scrambled}
      </p>
      {hintUsed && (
        <p className="mb-4 text-center text-sm text-aime-gold">Hint: {round.hint}</p>
      )}
      <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type the word…"
          autoCapitalize="characters"
          autoComplete="off"
          aria-label="Your guess"
          className={`${inputCls} text-center text-lg font-semibold uppercase tracking-widest`}
        />
        <button type="submit" className={primaryBtnCls}>
          Check
        </button>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={hintUsed}
            onClick={() => setHintUsed(true)}
            className={`${ghostBtnCls} flex-1`}
          >
            {hintUsed ? "Hint shown" : "Show hint (−30)"}
          </button>
          <button
            type="button"
            onClick={() => advance(0, false)}
            className={`${ghostBtnCls} flex-1`}
          >
            Skip word
          </button>
        </div>
      </form>
      <Feedback>{feedback}</Feedback>
    </div>
  );
}
