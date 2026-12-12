/**
 * Game catalog and server-side score validation.
 *
 * The client reports a score and how long the session took; the server
 * decides how many points that is worth. Scores above the game's maximum
 * or finished faster than physically plausible are rejected outright
 * (anti-cheat), and points are always capped per session and per day.
 */

export type GameCategory =
  | "memory"
  | "reflex"
  | "knowledge"
  | "logic"
  | "language"
  | "math"
  | "focus";

export interface GameDefinition {
  id: string;
  name: string;
  description: string;
  instructions: string;
  category: GameCategory;
  /** Highest score the game can legitimately produce. */
  maxScore: number;
  /** Fastest plausible completion time; faster submissions are rejected. */
  minDurationMs: number;
  /** Points awarded for a perfect (maxScore) session. */
  maxPointsPerSession: number;
  /** Maximum points earnable from this game per day. */
  dailyRewardCap: number;
}

export const GAME_CATALOG: readonly GameDefinition[] = [
  {
    id: "memory-match",
    name: "Memory Match",
    description: "Flip cards and find every matching pair.",
    instructions: "Tap two cards at a time. Match all pairs in as few moves as possible.",
    category: "memory",
    maxScore: 1000,
    minDurationMs: 8000,
    maxPointsPerSession: 40,
    dailyRewardCap: 120,
  },
  {
    id: "reaction-rush",
    name: "Reaction Rush",
    description: "Test how fast you react when the signal turns green.",
    instructions: "Wait for green, then tap as fast as you can. Tapping early scores zero for that round.",
    category: "reflex",
    maxScore: 500,
    minDurationMs: 3000,
    maxPointsPerSession: 25,
    dailyRewardCap: 75,
  },
  {
    id: "trivia-blitz",
    name: "Trivia Blitz",
    description: "Answer general-knowledge questions against the clock.",
    instructions: "Pick the correct answer for each question. Faster correct answers score more.",
    category: "knowledge",
    maxScore: 1000,
    minDurationMs: 15000,
    maxPointsPerSession: 50,
    dailyRewardCap: 150,
  },
  {
    id: "number-sequence",
    name: "Number Sequence",
    description: "Spot the pattern and complete the number sequence.",
    instructions: "Look at the sequence and choose the number that comes next.",
    category: "logic",
    maxScore: 800,
    minDurationMs: 10000,
    maxPointsPerSession: 40,
    dailyRewardCap: 120,
  },
  {
    id: "word-scramble",
    name: "Word Scramble",
    description: "Unscramble the letters to form the hidden word.",
    instructions: "Rearrange the letters into a valid English word before time runs out.",
    category: "language",
    maxScore: 800,
    minDurationMs: 12000,
    maxPointsPerSession: 40,
    dailyRewardCap: 120,
  },
  {
    id: "color-clash",
    name: "Color Clash",
    description: "Tap the colour of the word, not what the word says.",
    instructions: "A colour name appears in a different ink colour. Tap the ink colour, ignore the word.",
    category: "focus",
    maxScore: 600,
    minDurationMs: 8000,
    maxPointsPerSession: 30,
    dailyRewardCap: 90,
  },
  {
    id: "tap-targets",
    name: "Tap Targets",
    description: "Tap every target before it disappears.",
    instructions: "Targets appear at random positions. Tap as many as you can before time ends.",
    category: "reflex",
    maxScore: 600,
    minDurationMs: 10000,
    maxPointsPerSession: 30,
    dailyRewardCap: 90,
  },
  {
    id: "math-sprint",
    name: "Math Sprint",
    description: "Solve quick arithmetic problems against the clock.",
    instructions: "Answer each addition, subtraction and multiplication problem as fast as you can.",
    category: "math",
    maxScore: 1000,
    minDurationMs: 12000,
    maxPointsPerSession: 50,
    dailyRewardCap: 150,
  },
  {
    id: "pattern-memory",
    name: "Pattern Memory",
    description: "Watch the pattern light up, then repeat it.",
    instructions: "Memorise the sequence of highlighted tiles and tap them back in the same order.",
    category: "memory",
    maxScore: 900,
    minDurationMs: 10000,
    maxPointsPerSession: 45,
    dailyRewardCap: 135,
  },
  {
    id: "odd-one-out",
    name: "Odd One Out",
    description: "Find the one tile that is different from the rest.",
    instructions: "Scan the grid and tap the tile that does not match the others.",
    category: "focus",
    maxScore: 700,
    minDurationMs: 8000,
    maxPointsPerSession: 35,
    dailyRewardCap: 105,
  },
  {
    id: "speed-sort",
    name: "Speed Sort",
    description: "Sort the falling items into the right bins.",
    instructions: "Swipe each item into its matching category bin before it reaches the bottom.",
    category: "reflex",
    maxScore: 800,
    minDurationMs: 12000,
    maxPointsPerSession: 40,
    dailyRewardCap: 120,
  },
  {
    id: "emoji-match",
    name: "Emoji Match",
    description: "Match the emoji pairs hidden on the board.",
    instructions: "Flip tiles two at a time and match identical emojis with as few flips as possible.",
    category: "memory",
    maxScore: 1000,
    minDurationMs: 8000,
    maxPointsPerSession: 40,
    dailyRewardCap: 120,
  },
  {
    id: "logic-grid",
    name: "Logic Grid",
    description: "Solve small logic puzzles on a grid.",
    instructions: "Use the clues to place each symbol in the correct cell of the grid.",
    category: "logic",
    maxScore: 1000,
    minDurationMs: 20000,
    maxPointsPerSession: 50,
    dailyRewardCap: 150,
  },
  {
    id: "typing-rush",
    name: "Typing Rush",
    description: "Type the shown words as fast and accurately as you can.",
    instructions: "Type each word exactly as shown. Accuracy and speed both count.",
    category: "language",
    maxScore: 1000,
    minDurationMs: 15000,
    maxPointsPerSession: 45,
    dailyRewardCap: 135,
  },
  {
    id: "maze-runner",
    name: "Cyber Runner",
    description: "Dodge obsidian barriers across three lanes and collect AIME Coins.",
    instructions: "Tap Left, Center, or Right lanes to dodge obsidian barriers and collect AIME Coins.",
    category: "reflex",
    maxScore: 900,
    minDurationMs: 10000,
    maxPointsPerSession: 45,
    dailyRewardCap: 135,
  },
] as const;

const GAMES_BY_ID = new Map(GAME_CATALOG.map((game) => [game.id, game]));

export function getGameById(gameId: string): GameDefinition | undefined {
  return GAMES_BY_ID.get(gameId);
}

/**
 * Points for a score: proportional to maxScore, floored, and never above
 * maxPointsPerSession. Unknown games and invalid scores earn 0.
 */
export function pointsForScore(gameId: string, score: number): number {
  const game = GAMES_BY_ID.get(gameId);
  if (!game || !Number.isFinite(score) || score <= 0) return 0;
  const capped = Math.min(score, game.maxScore);
  return Math.min(
    game.maxPointsPerSession,
    Math.floor((capped / game.maxScore) * game.maxPointsPerSession),
  );
}

export interface GameScoreValidation {
  ok: boolean;
  reason?: string;
  /** Score after capping at the game's maximum (0 for unknown games). */
  cappedScore: number;
  /** Points to award; 0 whenever `ok` is false. */
  points: number;
}

/**
 * Validate a submitted game result. Impossible results (score above the
 * game's maximum, negative/non-integer score, or a duration faster than
 * the game's minimum plausible time) are rejected with 0 points.
 */
export function validateGameScore(
  gameId: string,
  score: number,
  durationMs: number,
): GameScoreValidation {
  const game = GAMES_BY_ID.get(gameId);
  if (!game) {
    return { ok: false, reason: `unknown game: ${gameId}`, cappedScore: 0, points: 0 };
  }
  if (!Number.isSafeInteger(score) || score < 0) {
    return {
      ok: false,
      reason: "score must be a non-negative integer",
      cappedScore: 0,
      points: 0,
    };
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return {
      ok: false,
      reason: "durationMs must be a positive number",
      cappedScore: Math.min(score, game.maxScore),
      points: 0,
    };
  }
  if (score > game.maxScore) {
    return {
      ok: false,
      reason: `score ${score} exceeds the maximum possible score ${game.maxScore} for ${game.id}`,
      cappedScore: game.maxScore,
      points: 0,
    };
  }
  if (durationMs < game.minDurationMs) {
    return {
      ok: false,
      reason: `duration ${durationMs}ms is faster than the minimum plausible ${game.minDurationMs}ms for ${game.id}`,
      cappedScore: score,
      points: 0,
    };
  }
  return { ok: true, cappedScore: score, points: pointsForScore(gameId, score) };
}
