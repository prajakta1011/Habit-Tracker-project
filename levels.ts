import type { DateKey, LevelInfo } from "./types";

/** XP needed to go from level n to n+1. Early levels are quick, later ones take effort. */
export function xpToNext(level: number): number {
  if (!Number.isInteger(level) || level < 1) throw new Error(`Invalid level: ${level}`);
  return Math.round(100 * Math.pow(level, 1.4));
}

export function levelFromXp(totalXp: number): LevelInfo {
  if (totalXp < 0 || !Number.isFinite(totalXp)) throw new Error(`Invalid XP: ${totalXp}`);
  let level = 1;
  let remaining = Math.floor(totalXp);
  while (remaining >= xpToNext(level)) {
    remaining -= xpToNext(level);
    level++;
  }
  return { level, xpIntoLevel: remaining, xpForNext: xpToNext(level) };
}

/** Levels gained when going from oldXp to newXp (0 if none). Drives the level-up animation. */
export function levelsGained(oldXp: number, newXp: number): number {
  return Math.max(0, levelFromXp(newXp).level - levelFromXp(oldXp).level);
}

// ---------- Streaks ----------

export const STREAK_THRESHOLD = 0.6;

/** Add days to a YYYY-MM-DD key. Uses UTC maths on purpose so DST never shifts the date. */
export function addDays(date: DateKey, days: number): DateKey {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d!));
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

/**
 * Consecutive days with completion ≥ threshold, counting back from today.
 * Today only counts once it has hit the threshold; if it hasn't yet, the streak
 * is still alive from yesterday (you have until midnight).
 */
export function currentStreak(
  completionByDate: Record<DateKey, number>,
  today: DateKey,
  threshold = STREAK_THRESHOLD,
): number {
  const hit = (d: DateKey) => (completionByDate[d] ?? 0) >= threshold;
  let day = hit(today) ? today : addDays(today, -1);
  let streak = 0;
  while (hit(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}
