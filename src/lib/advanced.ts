/**
 * Advanced engagement features (Hamster/Blum/Major-inspired, original):
 * leagues, daily combo, passive upgrade cards, teams.
 * Honest rules: leagues/combo are computed from real points/date only;
 * upgrade cards are a preview catalog — no passive points are credited
 * until a funded server-side system ships; teams are coming soon.
 */
export interface League { id: string; name: string; minPoints: number; icon: string; color: string }
export const LEAGUES: readonly League[] = [
  { id: "bronze", name: "Bronze League", minPoints: 0, icon: "military_tech", color: "text-amber-600" },
  { id: "silver", name: "Silver League", minPoints: 1000, icon: "military_tech", color: "text-slate-300" },
  { id: "gold", name: "Gold League", minPoints: 5000, icon: "workspace_premium", color: "text-brand-gold" },
  { id: "platinum", name: "Platinum League", minPoints: 15000, icon: "diamond", color: "text-brand-cyan" },
  { id: "diamond", name: "Diamond League", minPoints: 40000, icon: "diamond", color: "text-sky-300" },
  { id: "genesis", name: "Genesis League", minPoints: 100000, icon: "rocket_launch", color: "text-brand-lime" },
] as const;

export function leagueForPoints(points: number) {
  const safe = Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
  let current: League = LEAGUES[0]; let next: League | null = null;
  for (let i = 0; i < LEAGUES.length; i++) {
    if (safe >= LEAGUES[i].minPoints) { current = LEAGUES[i]; next = LEAGUES[i + 1] ?? null; } else break;
  }
  const progressPct = next ? Math.min(100, Math.round(((safe - current.minPoints) / (next.minPoints - current.minPoints)) * 100)) : 100;
  return { current, next, pointsToNext: next ? next.minPoints - safe : 0, progressPct };
}

export interface ComboTask { id: string; label: string; icon: string; href: string }
export const COMBO_POOL: readonly ComboTask[] = [
  { id: "checkin", label: "Daily check-in", icon: "redeem", href: "/app" },
  { id: "tap", label: "Tap & Earn session", icon: "touch_app", href: "/app/earn" },
  { id: "game", label: "Play any game", icon: "sports_esports", href: "/app/play" },
  { id: "task", label: "Complete a task", icon: "task_alt", href: "/app/earn" },
  { id: "invite", label: "Share invite link", icon: "group_add", href: "/app/referrals" },
  { id: "ad", label: "Watch a rewarded ad", icon: "play_circle", href: "/app/earn" },
  { id: "quiz", label: "Daily quiz", icon: "quiz", href: "/app/earn" },
  { id: "leaderboard", label: "Check leaderboard", icon: "leaderboard", href: "/app/leaderboard" },
] as const;

/** Deterministic daily combo (UTC date seed) — same for everyone today. */
export function dailyCombo(date = new Date()): ComboTask[] {
  const seed = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000;
  const picked: ComboTask[] = []; const used = new Set<number>();
  let s = Math.floor(seed) * 2654435761 >>> 0;
  while (picked.length < 3) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const idx = s % COMBO_POOL.length;
    if (!used.has(idx)) { used.add(idx); picked.push(COMBO_POOL[idx]); }
  }
  return picked;
}
export const comboKey = (date = new Date()) => `aime-combo-${date.toISOString().slice(0, 10)}`;

export interface UpgradeCard { id: string; name: string; description: string; icon: string; previewPerHour: number; unlockPoints: number }
export const UPGRADE_CARDS: readonly UpgradeCard[] = [
  { id: "tap-boost", name: "Tap Boost", description: "Stronger taps in Tap & Earn", icon: "touch_app", previewPerHour: 10, unlockPoints: 500 },
  { id: "game-arena", name: "Game Arena", description: "Bonus for daily game streaks", icon: "sports_esports", previewPerHour: 25, unlockPoints: 2000 },
  { id: "referral-engine", name: "Referral Engine", description: "Extra from active friends", icon: "group_add", previewPerHour: 50, unlockPoints: 5000 },
  { id: "season-vault", name: "Season Vault", description: "Season 1 loyalty multiplier", icon: "account_balance", previewPerHour: 120, unlockPoints: 15000 },
] as const;

export const TEAMS_STATUS = {
  available: false,
  title: "Teams / Tribes",
  message: "Coming soon — form a team, climb the team leaderboard together. No fake teams or members.",
} as const;
