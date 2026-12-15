import { EARLY_TAP_LIMIT, getSlotStarts, getTapTiming, isDue } from "./slots";
import { toMinutes } from "./time";
import type { Activity, DayScore, ScoreEvent, SlotConfig, Tap } from "./types";

/** All the tuning knobs in one place, so balancing the game never touches logic. */
export const POINTS = {
  tap: 10,
  lateTap: 3,
  rowClear: 25,
  columnClear: 50,
  boardClear: 100,
} as const;

/** Combo multiplier: 0-2 → x1, 3-5 → x1.5, 6+ → x2. */
export function comboMultiplier(combo: number): number {
  if (combo >= 6) return 2;
  if (combo >= 3) return 1.5;
  return 1;
}

const key = (activityId: string, slotIndex: number) => `${activityId}#${slotIndex}`;

/**
 * Score a single day. Rules (gentle mode):
 * - On-time tap: POINTS.tap × combo multiplier, then combo +1.
 * - Early tap (before its slot opened): counts exactly like on-time, for the first
 *   EARLY_TAP_LIMIT early taps of the day (earliest first). Any extra early taps
 *   (e.g. two offline devices syncing) are scored as late taps.
 * - Late tap (same day, later slot): POINTS.lateTap, no multiplier, combo resets.
 * - Missed cell (slot closed, no tap): 0 points, combo resets. Never negative.
 * - Row clear: every due cell in that slot tapped ON TIME.
 * - Column clear: every due cell for that activity tapped (late counts).
 * - Board clear: every due cell of the day tapped (late counts). Needs ≥1 due cell.
 * - Bonuses are flat (no multiplier) and only fire once the slot/day is fully resolved.
 * - Combo resets at the start of each day.
 * - Taps for cells that aren't due, or duplicates, are ignored.
 *
 * Cells are processed in reading order: slot by slot, activities in list order.
 *
 * @param currentSlotIndex slot open right now; pass slotCount (or more) for a past day.
 */
export function scoreDay(
  config: SlotConfig,
  activities: Activity[],
  taps: Tap[],
  currentSlotIndex: number,
): DayScore {
  const slotCount = getSlotStarts(config).length;
  const tapByCell = new Map<string, Tap>();
  for (const t of taps) {
    const a = activities.find((x) => x.id === t.activityId);
    if (!a || !isDue(a, t.slotIndex) || t.slotIndex >= slotCount) continue;
    const k = key(t.activityId, t.slotIndex);
    const prev = tapByCell.get(k);
    // Keep the earliest tap if there are duplicates.
    if (!prev || toMinutes(t.tappedAt) < toMinutes(prev.tappedAt)) tapByCell.set(k, t);
  }

  // Early taps that count as on-time: the first EARLY_TAP_LIMIT of the day, by tap time.
  const allowedEarly = new Set(
    [...tapByCell.values()]
      .filter((t) => getTapTiming(config, t) === "early")
      .sort((x, y) => toMinutes(x.tappedAt) - toMinutes(y.tappedAt))
      .slice(0, EARLY_TAP_LIMIT),
  );
  const countsAsOnTime = (t: Tap) => getTapTiming(config, t) === "on-time" || allowedEarly.has(t);

  const events: ScoreEvent[] = [];
  let combo = 0;
  let due = 0;
  let completed = 0;

  for (let s = 0; s < slotCount; s++) {
    const dueHere = activities.filter((a) => isDue(a, s));
    let onTimeInRow = 0;
    for (const a of dueHere) {
      due++;
      const tap = tapByCell.get(key(a.id, s));
      if (tap && countsAsOnTime(tap)) {
        completed++;
        onTimeInRow++;
        const points = Math.round(POINTS.tap * comboMultiplier(combo));
        combo++;
        events.push({ kind: "tap", points, slotIndex: s, activityId: a.id, combo });
      } else if (tap) {
        completed++;
        combo = 0;
        events.push({ kind: "late-tap", points: POINTS.lateTap, slotIndex: s, activityId: a.id, combo });
      } else if (s < currentSlotIndex) {
        combo = 0; // missed: no points, just a combo reset
      }
    }
    if (dueHere.length > 0 && onTimeInRow === dueHere.length) {
      events.push({ kind: "row-clear", points: POINTS.rowClear, slotIndex: s });
    }
  }

  for (const a of activities) {
    let n = 0;
    let done = 0;
    for (let s = 0; s < slotCount; s++) {
      if (!isDue(a, s)) continue;
      n++;
      if (tapByCell.has(key(a.id, s))) done++;
    }
    if (n > 0 && done === n) events.push({ kind: "column-clear", points: POINTS.columnClear, activityId: a.id });
  }

  if (due > 0 && completed === due) events.push({ kind: "board-clear", points: POINTS.boardClear });

  return {
    events,
    total: events.reduce((sum, e) => sum + e.points, 0),
    combo,
    completion: due === 0 ? 0 : completed / due,
  };
}
