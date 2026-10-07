import { describe, expect, it } from "vitest";
import { combineDateTime, dayRange, parseDateParam, toDateParam } from "@/lib/dates";
import { ageFrom, formatMinutes } from "@/lib/format";

describe("date helpers", () => {
  it("parses only valid calendar days", () => {
    expect(parseDateParam("2026-10-07")?.getDate()).toBe(7);
    expect(parseDateParam("2026-02-30")).toBeNull();
    expect(parseDateParam("07/10/2026")).toBeNull();
    expect(parseDateParam(undefined)).toBeNull();
  });

  it("round-trips a date parameter", () => {
    expect(toDateParam(parseDateParam("2026-01-05")!)).toBe("2026-01-05");
  });

  it("builds a one-day range, defaulting to today", () => {
    const { start, end } = dayRange("2026-10-07");
    expect(end.getTime() - start.getTime()).toBe(24 * 3600 * 1000);
    const today = dayRange("not-a-date", new Date(2026, 9, 7, 15, 30));
    expect(toDateParam(today.start)).toBe("2026-10-07");
  });

  it("combines a day and a time", () => {
    const date = combineDateTime("2026-10-07", "14:45")!;
    expect([date.getHours(), date.getMinutes()]).toEqual([14, 45]);
    expect(combineDateTime("2026-10-07", "25:00")).toBeNull();
  });
});

describe("format helpers", () => {
  it("formats durations in minutes and hours", () => {
    expect(formatMinutes(8)).toBe("8 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(65)).toBe("1 h 05");
  });

  it("computes an age from a birth date", () => {
    const birth = new Date("1974-05-14T00:00:00Z");
    expect(ageFrom(birth, new Date("2026-05-13T12:00:00Z"))).toBe(51);
    expect(ageFrom(birth, new Date("2026-05-14T12:00:00Z"))).toBe(52);
  });
});
