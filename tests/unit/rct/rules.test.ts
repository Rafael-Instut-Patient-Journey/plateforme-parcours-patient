import { describe, expect, it } from "vitest";
import { upcomingRctDate } from "@/modules/rct/rules";

// November 2026: Thursday 19 and Thursday 26.
const local = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);

describe("upcoming weekly meeting (Thursday 12:30, 90 minutes)", () => {
  it("is this week's Thursday from Friday to Thursday noon", () => {
    expect(upcomingRctDate(local(20, 9))).toEqual(local(26, 12, 30)); // Friday
    expect(upcomingRctDate(local(25, 18))).toEqual(local(26, 12, 30)); // Wednesday
    expect(upcomingRctDate(local(26, 8))).toEqual(local(26, 12, 30)); // Thursday morning
  });

  it("stays the current one while it is being held", () => {
    expect(upcomingRctDate(local(26, 13, 30))).toEqual(local(26, 12, 30));
  });

  it("moves to next week once it is over", () => {
    expect(upcomingRctDate(local(26, 14, 0))).toEqual(local(26 + 7, 12, 30));
  });

  it("follows the configured day and time", () => {
    const config = { rctWeekday: 2, rctTime: "08:00", rctDurationMinutes: 60 } as const;
    expect(upcomingRctDate(local(25, 9), config as never)).toEqual(local(1 + 30, 8)); // Tue 1 Dec
  });
});
