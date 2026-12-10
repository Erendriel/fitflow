/**
 * Levels. Total XP required to BE at level n is round(100 * (n - 1)^1.5), n >= 1:
 * level 1 = 0 XP, level 2 = 100, level 3 = 283, level 4 = 520, level 5 = 800.
 * (The spec text "level n needs 100 * n^1.5" is read with n counted from 0, so a new user is level 1 at 0 XP.)
 */
export const xpForLevel = (n: number) => Math.round(100 * Math.max(0, n - 1) ** 1.5);

export type LevelInfo = { level: number; xpIntoLevel: number; xpForNext: number; progress: number };

export function levelFromXp(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= total) level++;
  const xpIntoLevel = total - xpForLevel(level);
  const xpForNext = xpForLevel(level + 1) - xpForLevel(level);
  return { level, xpIntoLevel, xpForNext, progress: xpIntoLevel / xpForNext };
}
