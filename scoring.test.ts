import { describe, expect, it } from "vitest";
import { POINTS, comboMultiplier, scoreDay, type Activity, type SlotConfig, type Tap } from "../src";

// 3 slots: 9:00, 12:00, 15:00
const cfg: SlotConfig = { start: "09:00", end: "15:00", intervalMinutes: 180 };
const A: Activity = { id: "a", name: "Water", slots: "all" };
const B: Activity = { id: "b", name: "Stretch", slots: "all" };
const PAST_DAY = 99; // every slot closed

const tap = (activityId: string, slotIndex: number, tappedAt: string): Tap => ({
  activityId,
  date: "2026-12-11",
  slotIndex,
  tappedAt,
});
// Five minutes into each slot: "09:05", "12:05", "15:05"
const onTime = (id: string, s: number) => tap(id, s, ["09:05", "12:05", "15:05"][s]!);

describe("comboMultiplier", () => {
  it("steps x1 → x1.5 → x2", () => {
    expect([0, 2, 3, 5, 6, 20].map(comboMultiplier)).toEqual([1, 1, 1.5, 1.5, 2, 2]);
  });
});

describe("scoreDay", () => {
  it("scores nothing for an empty day, and never goes negative", () => {
    const r = scoreDay(cfg, [A, B], [], PAST_DAY);
    expect(r.total).toBe(0);
    expect(r.completion).toBe(0);
  });

  it("gives a single on-time tap the base points", () => {
    const r = scoreDay(cfg, [A], [onTime("a", 0)], 0);
    expect(r.events[0]).toMatchObject({ kind: "tap", points: POINTS.tap, combo: 1 });
  });

  it("applies the combo multiplier from the 4th on-time tap", () => {
    // A and B in slots 0 and 1 → 4 on-time taps. 4th tap is at combo 3 → x1.5.
    const taps = [onTime("a", 0), onTime("b", 0), onTime("a", 1), onTime("b", 1)];
    const r = scoreDay(cfg, [A, B], taps, 1);
    const tapPoints = r.events.filter((e) => e.kind === "tap").map((e) => e.points);
    expect(tapPoints).toEqual([10, 10, 10, 15]);
  });

  it("resets the combo on a missed cell", () => {
    // slot 0: A on time, B missed. slot 1: A on time → combo back to 1.
    const r = scoreDay(cfg, [A, B], [onTime("a", 0), onTime("a", 1)], 2);
    const last = r.events.filter((e) => e.kind === "tap").at(-1);
    expect(last?.combo).toBe(1);
  });

  it("gives a late tap flat late points and resets the combo", () => {
    const r = scoreDay(cfg, [A], [tap("a", 0, "13:00")], 1);
    expect(r.events[0]).toMatchObject({ kind: "late-tap", points: POINTS.lateTap, combo: 0 });
  });

  it("awards row, column and board bonuses for a perfect day", () => {
    const taps = [0, 1, 2].flatMap((s) => [onTime("a", s), onTime("b", s)]);
    const r = scoreDay(cfg, [A, B], taps, PAST_DAY);
    const kinds = r.events.map((e) => e.kind);
    expect(kinds.filter((k) => k === "row-clear")).toHaveLength(3);
    expect(kinds.filter((k) => k === "column-clear")).toHaveLength(2);
    expect(kinds.filter((k) => k === "board-clear")).toHaveLength(1);
    expect(r.completion).toBe(1);
  });

  it("does not give a row clear if any tap in the row was late", () => {
    const r = scoreDay(cfg, [A, B], [onTime("a", 0), tap("b", 0, "12:30")], PAST_DAY);
    expect(r.events.some((e) => e.kind === "row-clear")).toBe(false);
  });

  it("ignores duplicate taps on the same cell", () => {
    const r = scoreDay(cfg, [A], [onTime("a", 0), onTime("a", 0)], 0);
    expect(r.events.filter((e) => e.kind === "tap")).toHaveLength(1);
  });

  it.todo("ignores taps on cells that are not due (activity.slots excludes that slot)");
  it.todo("does not treat the current slot as missed (combo survives until the slot closes)");
  it.todo("gives a column clear even when some taps were late");
  it.todo("gives no board clear on a day with zero due cells");
  it.todo("keeps the earliest tap when duplicates disagree on on-time vs late");
  it.todo("ignores taps for an unknown activity id");
});

describe("scoreDay: early taps (max 3 a day, full points)", () => {
  // cfg slots: 09:00, 12:00, 15:00. Activities A and B.

  it("scores an early tap like an on-time tap (full points, combo +1)", () => {
    const r = scoreDay(cfg, [A], [tap("a", 1, "10:00")], 0);
    expect(r.events[0]).toMatchObject({ kind: "tap", points: POINTS.tap, combo: 1 });
  });

  it("scores a tap before the first slot of the day as early, not late (yoga at 07:00)", () => {
    const r = scoreDay(cfg, [A], [tap("a", 0, "07:00")], 0);
    expect(r.events[0]).toMatchObject({ kind: "tap", points: POINTS.tap });
  });

  it("lets early taps count towards a row clear", () => {
    const r = scoreDay(cfg, [A, B], [tap("a", 1, "10:00"), tap("b", 1, "10:01")], 1);
    expect(r.events.some((e) => e.kind === "row-clear" && e.slotIndex === 1)).toBe(true);
  });

  it("gives full points to only the first 3 early taps; the rest score as late", () => {
    // 4 early taps (e.g. two phones offline, synced later). Earliest three win.
    const taps = [
      tap("a", 1, "09:10"),
      tap("b", 1, "09:20"),
      tap("a", 2, "09:30"),
      tap("b", 2, "09:40"), // 4th early tap → late
    ];
    const r = scoreDay(cfg, [A, B], taps, 0);
    const byCell = (id: string, s: number) => r.events.find((e) => e.activityId === id && e.slotIndex === s);
    expect(byCell("a", 1)?.kind).toBe("tap");
    expect(byCell("b", 1)?.kind).toBe("tap");
    expect(byCell("a", 2)?.kind).toBe("tap");
    expect(byCell("b", 2)).toMatchObject({ kind: "late-tap", points: POINTS.lateTap });
  });

  it.todo("picks the 3 earliest by tap time, not by board order",() => {
  
    const taps=[
     tap("a",0, "08:00"),
     tap("a",1, "11:00"),
     tap("b", 0, "05:00"),
     tap("c", 0, "08:30") //this is some other activity - unrelated
    ];


  });
  it("does not count on-time taps towards the early limit", () => {
    const taps = [
      // 3 on-time taps: these must NOT use up the early allowance
      onTime("a", 0),
      onTime("b", 0),
      onTime("a", 1),
      // 3 early taps (tapped at 09:xx for slots 1 and 2): still within the limit of 3
      tap("b", 1, "09:10"),
      tap("a", 2, "09:20"),
      tap("b", 2, "09:30"),
    ];
    const r = scoreDay(cfg, [A, B], taps, PAST_DAY);
    const byCell = (id: string, s: number) => r.events.find((e) => e.activityId === id && e.slotIndex === s);
    // If on-time taps wrongly counted, some of these would be downgraded to "late-tap".
    expect(byCell("b", 1)?.kind).toBe("tap");
    expect(byCell("a", 2)?.kind).toBe("tap");
    expect(byCell("b", 2)?.kind).toBe("tap");
  });
});
