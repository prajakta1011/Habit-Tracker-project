import { describe, expect, it } from "vitest";
import { addDays, currentStreak, levelFromXp, levelsGained, xpToNext } from "../src";

describe("levels", () => {
  it("starts at level 1 with 0 XP", () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100 });
  });

  it("levels up exactly on the threshold", () => {
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
  });

  it("needs more XP for each level", () => {
    for (let n = 1; n < 50; n++) expect(xpToNext(n + 1)).toBeGreaterThan(xpToNext(n));
  });

  it("counts multiple levels gained in one jump", () => {
    const xp = xpToNext(1) + xpToNext(2);
    expect(levelsGained(0, xp)).toBe(2);
  });

  it.todo("throws on negative or non-finite XP");
  it.todo("floors fractional XP");
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it.todo("handles leap years (2028-02-28 + 1)");
  it.todo("is not shifted by DST changes (e.g. 2027-03-28 in the UK)");
});

describe("currentStreak", () => {
  const today = "2026-12-11";

  it("counts consecutive days at or above the threshold", () => {
    const days = { "2026-12-11": 1, "2026-12-10": 0.6, "2026-12-09": 0.8, "2026-12-08": 0.2 };
    expect(currentStreak(days, today)).toBe(3);
  });

  it("keeps yesterday's streak alive if today isn't done yet", () => {
    const days = { "2026-12-11": 0.1, "2026-12-10": 1, "2026-12-09": 1 };
    expect(currentStreak(days, today)).toBe(2);
  });

  it.todo("is 0 when both today and yesterday are below the threshold");
  it.todo("treats a missing date as 0% completion");
});
