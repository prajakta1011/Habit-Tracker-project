/**
 * Core domain types. The engine is pure: no dates from the system clock,
 * no I/O. Callers pass "now" in explicitly, which keeps everything testable.
 */

/** Minutes since local midnight, 0..1439. */
export type Minutes = number;

/** Local wall-clock time, 24h "HH:MM", e.g. "09:05", "21:30". */
export type LocalTime = string;

/** Local calendar date, "YYYY-MM-DD". */
export type DateKey = string;

/**
 * Slots are generated from a fixed interval, e.g. start "07:30", end "21:00",
 * every 90 minutes gives 07:30, 09:00, 10:30 … 19:30, 21:00. Each slot's window
 * runs until the next slot starts; the last slot's window runs until midnight.
 */
export interface SlotConfig {
  /** First slot of the day, e.g. "07:30". */
  start: LocalTime;
  /** Latest time a slot may start (inclusive), e.g. "21:00". */
  end: LocalTime;
  /** Gap between slots in whole minutes, e.g. 180 for every 3 hours. */
  intervalMinutes: number;
}

export interface Activity {
  id: string;
  name: string;
  /** Slot indexes this activity is due in, or "all". */
  slots: number[] | "all";
}

/** A tap is the only thing we store. Everything else is derived. */
export interface Tap {
  activityId: string;
  date: DateKey;
  /** The slot (row) the tap is for. */
  slotIndex: number;
  /** When the tap happened, local time on the same date, e.g. "12:30". */
  tappedAt: LocalTime;
}

export type CellState =
  | "off" // activity is not due in this slot
  | "upcoming" // slot hasn't started yet
  | "current" // slot is open now, not tapped yet
  | "done" // tapped while its slot was open
  | "late" // tapped in a later slot, same day
  | "missed"; // slot passed, never tapped

export type ScoreEventKind = "tap" | "late-tap" | "row-clear" | "column-clear" | "board-clear";

export interface ScoreEvent {
  kind: ScoreEventKind;
  points: number;
  slotIndex?: number;
  activityId?: string;
  /** Combo count after this event (tap events only). */
  combo?: number;
}

export interface DayScore {
  events: ScoreEvent[];
  total: number;
  /** Combo at the end of the day (resets each day). */
  combo: number;
  /** Share of due cells completed, on time or late, 0..1. */
  completion: number;
}

export interface LevelInfo {
  level: number; // starts at 1
  xpIntoLevel: number;
  xpForNext: number;
}
