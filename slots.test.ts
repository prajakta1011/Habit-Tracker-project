import { describe, expect, it } from "vitest";
import {
  EARLY_TAP_LIMIT,
  canTap,
  countEarlyTaps,
  getCellState,
  getTapTiming,
  getSlotIndexAt,
  getSlotStarts,
  toLocalTime,
  type Activity,
  type SlotConfig,
} from "../src";

const cfg: SlotConfig = { start: "09:00", end: "21:00", intervalMinutes: 180 };
const h = (hours: number, mins = 0) => hours * 60 + mins;
const water: Activity = { id: "water", name: "Water", slots: "all" };
const read: Activity = { id: "read", name: "Read", slots: [3, 4] };
const slotTimes = (c: SlotConfig) => getSlotStarts(c).map(toLocalTime);

describe("getSlotStarts", () => {
  it("builds 09:00 … 21:00 for every 3 hours", () => {
    expect(slotTimes(cfg)).toEqual(["09:00", "12:00", "15:00", "18:00", "21:00"]);
  });

  it("supports a half-hour start and a 90-minute interval", () => {
    const early: SlotConfig = { start: "07:30", end: "12:00", intervalMinutes: 90 };
    expect(slotTimes(early)).toEqual(["07:30", "09:00", "10:30", "12:00"]);
  });

  it("allows a single slot when start equals end", () => {
    expect(slotTimes({ start: "20:00", end: "20:00", intervalMinutes: 60 })).toEqual(["20:00"]);
  });

  it("rejects a start after the end", () => {
    expect(() => getSlotStarts({ start: "22:00", end: "08:00", intervalMinutes: 120 })).toThrow();
  });

  it.each([
    { start: "9:00", end: "21:00", intervalMinutes: 180 },
    { start: "09:00", end: "24:00", intervalMinutes: 180 },
  ])("rejects badly formatted times: %j", (bad) => {
    expect(() => getSlotStarts(bad)).toThrow();
  });

  it.todo("rejects intervalMinutes of 0, negative or fractional (e.g. 90.5)");
  it.todo("stops before end when the interval doesn't land on it (e.g. 09:00-20:00 every 180 → last slot 18:00)");
});

describe("getSlotIndexAt", () => {
  it("is -1 before the first slot", () => {
    expect(getSlotIndexAt(cfg, h(8, 59))).toBe(-1);
  });

  it("switches slot exactly on the boundary", () => {
    expect(getSlotIndexAt(cfg, h(11, 59))).toBe(0);
    expect(getSlotIndexAt(cfg, h(12))).toBe(1);
  });

  it("keeps the last slot open until midnight", () => {
    expect(getSlotIndexAt(cfg, h(23, 59))).toBe(4);
  });

  it.todo("throws for minutes outside 0..1439");
});

describe("getCellState", () => {
  it("is off when the activity is not due in that slot", () => {
    expect(getCellState(cfg, read, 0, 2, undefined)).toBe("off");
  });

  it("is current / upcoming / missed relative to now", () => {
    expect(getCellState(cfg, water, 2, 2, undefined)).toBe("current");
    expect(getCellState(cfg, water, 3, 2, undefined)).toBe("upcoming");
    expect(getCellState(cfg, water, 1, 2, undefined)).toBe("missed");
  });

  it("is done for an on-time tap and late for a later one", () => {
    const onTime = { activityId: "water", date: "2026-12-11", slotIndex: 1, tappedAt: "12:30" };
    const late = { ...onTime, tappedAt: "16:00" };
    expect(getCellState(cfg, water, 1, 3, onTime)).toBe("done");
    expect(getCellState(cfg, water, 1, 3, late)).toBe("late");
  });

  it("shows an early tap as done, even before its slot opens", () => {
    const early = { activityId: "water", date: "2026-12-11", slotIndex: 3, tappedAt: "10:00" };
    expect(getCellState(cfg, water, 3, 0, early)).toBe("done");
  });
});

describe("getTapTiming", () => {
  // Slot 1 is 12:00–14:59
  const tapAt = (tappedAt: string) => ({ activityId: "water", date: "2026-12-11", slotIndex: 1, tappedAt });

  it("is early before the slot, on-time inside it, late after it", () => {
    expect(getTapTiming(cfg, tapAt("11:59"))).toBe("early");
    expect(getTapTiming(cfg, tapAt("12:00"))).toBe("on-time");
    expect(getTapTiming(cfg, tapAt("14:59"))).toBe("on-time");
    expect(getTapTiming(cfg, tapAt("15:00"))).toBe("late");
  });

  it("counts a tap before the first slot of the day as early (yoga at 07:00)", () => {
    expect(getTapTiming(cfg, { ...tapAt("07:00"), slotIndex: 0 })).toBe("early");
  });
});

describe("canTap", () => {
  it("allows current and past slots", () => {
    expect(canTap(cfg, water, 2, h(15, 10))).toBe(true);
    expect(canTap(cfg, water, 0, h(15, 10))).toBe(true);
  });

  it("allows a future slot while early taps remain (0, 1 or 2 used)", () => {
    expect(canTap(cfg, water, 3, h(15, 10), 0)).toBe(true);
    expect(canTap(cfg, water, 4, h(15, 10), 2)).toBe(true);
  });

  it("blocks the 4th early tap of the day", () => {
    expect(EARLY_TAP_LIMIT).toBe(3);
    expect(canTap(cfg, water, 3, h(15, 10), 3)).toBe(false);
  });

  it("still allows current and past slots when all early taps are used", () => {
    expect(canTap(cfg, water, 2, h(15, 10), 3)).toBe(true);
  });

  it("allows an early tap before the first slot opens (07:00, first slot 09:00)", () => {
    expect(canTap(cfg, water, 0, h(7), 0)).toBe(true);
  });

  it("refuses a slot that doesn't exist", () => {
    expect(canTap(cfg, water, 5, h(15, 10), 0)).toBe(false);
  });

  it.todo("refuses a tap on a cell that is not due (off), even with early taps left");
});

describe("countEarlyTaps", () => {
  it("counts only taps made before their slot opened", () => {
    const taps = [
      { activityId: "water", date: "2026-12-11", slotIndex: 1, tappedAt: "10:00" }, // early
      { activityId: "water", date: "2026-12-11", slotIndex: 2, tappedAt: "10:05" }, // early
      { activityId: "water", date: "2026-12-11", slotIndex: 0, tappedAt: "10:10" }, // on time
    ];
    expect(countEarlyTaps(cfg, taps)).toBe(2);
  });
});
