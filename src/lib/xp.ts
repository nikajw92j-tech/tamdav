// XP and level progression. Pure functions, shared by server and client.

/** XP awarded for a round: 1 XP per 50 points (max 100). */
export function xpForRound(score: number): number {
  return Math.max(0, Math.floor(score / 50));
}

/** Bonus XP for finishing a full (non-practice) game. */
export const GAME_COMPLETION_XP = 100;

/** Total XP needed to reach `level` (level 1 = 0 XP). */
export function xpToReachLevel(level: number): number {
  return 250 * (level - 1) * level;
}

export function levelFromXp(xp: number): number {
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 62.5)) / 2));
  while (xpToReachLevel(level + 1) <= xp) level++;
  while (level > 1 && xpToReachLevel(level) > xp) level--;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const base = xpToReachLevel(level);
  const next = xpToReachLevel(level + 1);
  return {
    level,
    xp,
    currentLevelXp: xp - base,
    nextLevelXp: next - base,
    percent: Math.min(100, Math.round(((xp - base) / (next - base)) * 100)),
  };
}
