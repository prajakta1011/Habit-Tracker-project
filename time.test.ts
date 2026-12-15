import { describe, expect, it } from "vitest";
import { isLocalTime, toLocalTime, toMinutes } from "../src";

describe("toMinutes", () => {
  it("converts HH:MM to minutes since midnight", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("12:30")).toBe(750);
    expect(toMinutes("23:59")).toBe(1439);
  });

  it.each(["24:00", "9:05", "12:60", "12-30", "", " 12:30"])("rejects %j", (bad) => {
    expect(() => toMinutes(bad)).toThrow();
  });
});

describe("toLocalTime", () => {
  it("pads hours and minutes", () => {
    expect(toLocalTime(0)).toBe("00:00");
    expect(toLocalTime(545)).toBe("09:05");
  });

  it("round-trips every minute of the day", () => {
    for (let m = 0; m < 1440; m++) expect(toMinutes(toLocalTime(m))).toBe(m);
  });

  it.todo("throws for 1440, -1 and 12.5");
});

describe("isLocalTime", () => {
  it("accepts valid and rejects invalid times", () => {
    expect(isLocalTime("07:45")).toBe(true);
    expect(isLocalTime("7:45")).toBe(false);
  });
});
