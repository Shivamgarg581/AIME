/**
 * Levels and achievements — pure functions of a user's stats.
 * Levels are based on lifetime verified points and never go down.
 */

export interface LevelDefinition {
  /** 1-based level number. */
  level: number;
  name: string;
  /** Lifetime verified points needed to reach this level. */
  minPoints: number;
}

export const LEVELS: readonly LevelDefinition[] = [
  { level: 1, name: "Explorer", minPoints: 0 },
  { level: 2, name: "Builder", minPoints: 500 },
  { level: 3, name: "Achiever", minPoints: 2000 },
  { level: 4, name: "Trailblazer", minPoints: 5000 },
  { level: 5, name: "Pioneer", minPoints: 10000 },
  { level: 6, name: "Champion", minPoints: 25000 },
  { level: 7, name: "Legend", minPoints: 50000 },
  { level: 8, name: "Genesis Champion", minPoints: 100000 },
] as const;

export interface LevelProgress {
  current: LevelDefinition;
  /** Next level, or null at the top level. */
  next: LevelDefinition | null;
  /** Points still needed for the next level (0 at the top level). */
  pointsToNext: number;
  /** Progress from current to next level in basis points (10000 at top). */
  progressBps: number;
}

export function levelForPoints(points: number): LevelProgress {
  const safePoints =
    Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;

  let current: LevelDefinition = LEVELS[0];
  let next: LevelDefinition | null = null;
  for (let i = 0; i < LEVELS.length; i++) {
    if (safePoints >= LEVELS[i].minPoints) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    } else {
      break;
    }
  }

  if (!next) {
    return { current, next: null, pointsToNext: 0, progressBps: 10000 };
  }
  const span = next.minPoints - current.minPoints;
  const done = safePoints - current.minPoints;
  return {
    current,
    next,
    pointsToNext: next.minPoints - safePoints,
    progressBps: span > 0 ? Math.min(10000, Math.floor((done / span) * 10000)) : 10000,
  };
}

export interface UserStats {
  totalPoints: number;
  tasksCompleted: number;
  gamesPlayed: number;
  referralsQualified: number;
  checkins: number;
  streakDays: number;
  walletConnected: boolean;
}

export type AchievementMetric = keyof UserStats;

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  metric: AchievementMetric;
  /** Value of `metric` needed to unlock. For walletConnected, 1 = connected. */
  threshold: number;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  { id: "first-steps", name: "First Steps", description: "Earn your first 100 points.", metric: "totalPoints", threshold: 100 },
  { id: "rising-star", name: "Rising Star", description: "Earn 1,000 points.", metric: "totalPoints", threshold: 1000 },
  { id: "point-master", name: "Point Master", description: "Earn 10,000 points.", metric: "totalPoints", threshold: 10000 },
  { id: "task-starter", name: "Task Starter", description: "Complete your first task.", metric: "tasksCompleted", threshold: 1 },
  { id: "task-pro", name: "Task Pro", description: "Complete 25 tasks.", metric: "tasksCompleted", threshold: 25 },
  { id: "game-on", name: "Game On", description: "Play your first game.", metric: "gamesPlayed", threshold: 1 },
  { id: "arcade-regular", name: "Arcade Regular", description: "Play 50 games.", metric: "gamesPlayed", threshold: 50 },
  { id: "connector", name: "Connector", description: "Have 1 qualified referral.", metric: "referralsQualified", threshold: 1 },
  { id: "community-builder", name: "Community Builder", description: "Have 10 qualified referrals.", metric: "referralsQualified", threshold: 10 },
  { id: "consistent", name: "Consistent", description: "Check in on 7 days.", metric: "checkins", threshold: 7 },
  { id: "on-fire", name: "On Fire", description: "Reach a 7-day check-in streak.", metric: "streakDays", threshold: 7 },
  { id: "wallet-ready", name: "Wallet Ready", description: "Connect and verify a Solana wallet.", metric: "walletConnected", threshold: 1 },
] as const;

export interface AchievementProgress {
  achievement: AchievementDefinition;
  unlocked: boolean;
  /** Current value of the metric (walletConnected counts as 0/1). */
  progress: number;
  threshold: number;
}

function metricValue(stats: UserStats, metric: AchievementMetric): number {
  const value = stats[metric];
  if (typeof value === "boolean") return value ? 1 : 0;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Evaluate every achievement against the user's stats. Pure, no side effects. */
export function evaluateAchievements(stats: UserStats): AchievementProgress[] {
  return ACHIEVEMENTS.map((achievement) => {
    const progress = metricValue(stats, achievement.metric);
    return {
      achievement,
      unlocked: progress >= achievement.threshold,
      progress: Math.min(progress, achievement.threshold),
      threshold: achievement.threshold,
    };
  });
}
