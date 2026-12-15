import { isLocalTime, toMinutes } from "./time";
import type { Activity, CellState, Minutes, SlotConfig, Tap } from "./types";

const DAY_END: Minutes = 24 * 60;

export function validateSlotConfig(c: SlotConfig): void {
  const ok =
    isLocalTime(c.start) &&
    isLocalTime(c.end) &&
    toMinutes(c.start) <= toMinutes(c.end) &&
    Number.isInteger(c.intervalMinutes) &&
    c.intervalMinutes > 0;
  if (!ok) throw new Error(`Invalid slot config: ${JSON.stringify(c)}`);
}

/** Start time of every slot, in minutes since midnight. */
export function getSlotStarts(c: SlotConfig): Minutes[] {
  validateSlotConfig(c);
  const starts: Minutes[] = [];
  const end = toMinutes(c.end);
  for (let m = toMinutes(c.start); m <= end; m += c.intervalMinutes) starts.push(m);
  return starts;
}

/**
 * Which slot is open at a given time. -1 before the first slot.
 * A slot is open from its start until the next slot's start (last one: midnight).
 */
export function getSlotIndexAt(c: SlotConfig, now: Minutes): number {
  const starts = getSlotStarts(c);
  if (now < 0 || now >= DAY_END) throw new Error(`Minutes out of range: ${now}`);
  let idx = -1;
  for (let i = 0; i < starts.length; i++) {
    if (now >= starts[i]!) idx = i;
  }
  return idx;
}

export function isDue(a: Activity, slotIndex: number): boolean {
  return a.slots === "all" || a.slots.includes(slotIndex);
}

/** How many tiles a person may tick before their time, per day. */
export const EARLY_TAP_LIMIT = 3;

export type TapTiming = "early" | "on-time" | "late";

/**
 * Was the tap made before its slot opened, while it was open, or after?
 * e.g. slot 08:00–11:00: tapped 07:00 → early, 09:30 → on-time, 12:00 → late.
 */
export function getTapTiming(c: SlotConfig, tap: Tap): TapTiming {
  const slotAtTapTime = getSlotIndexAt(c, toMinutes(tap.tappedAt));
  if (slotAtTapTime === tap.slotIndex) return "on-time";
  return slotAtTapTime < tap.slotIndex ? "early" : "late";
}

export function isOnTime(c: SlotConfig, tap: Tap): boolean {
  return getTapTiming(c, tap) === "on-time";
}

/** Number of early taps in one day's taps. */
export function countEarlyTaps(c: SlotConfig, taps: Tap[]): number {
  return taps.filter((t) => getTapTiming(c, t) === "early").length;
}

/**
 * Can this tile be tapped right now?
 * - Current or earlier slot (today): yes.
 * - Future slot: yes, but only while fewer than EARLY_TAP_LIMIT early taps are used today.
 * - Not due, or a slot that doesn't exist: no.
 */
export function canTap(
  c: SlotConfig,
  a: Activity,
  slotIndex: number,
  now: Minutes,
  earlyTapsUsedToday = 0,
): boolean {
  const slotCount = getSlotStarts(c).length;
  if (!isDue(a, slotIndex) || slotIndex < 0 || slotIndex >= slotCount) return false;
  if (slotIndex <= getSlotIndexAt(c, now)) return true;
  return earlyTapsUsedToday < EARLY_TAP_LIMIT;
}

/**
 * State of one grid cell.
 * @param currentSlotIndex slot open right now; pass slotCount for a past day (all closed).
 */
export function getCellState(
  c: SlotConfig,
  a: Activity,
  slotIndex: number,
  currentSlotIndex: number,
  tap: Tap | undefined,
): CellState {
  if (!isDue(a, slotIndex)) return "off";
  if (tap) return getTapTiming(c, tap) === "late" ? "late" : "done"; // early counts as done
  if (slotIndex > currentSlotIndex) return "upcoming";
  if (slotIndex === currentSlotIndex) return "current";
  return "missed";
}
