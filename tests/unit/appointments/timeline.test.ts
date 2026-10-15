import { describe, expect, it } from "vitest";
import { splitAppointments } from "@/modules/appointments/timeline";

const now = new Date(2026, 9, 15, 14, 0);
const at = (day: number, hour: number) => new Date(2026, 9, day, hour, 0);

describe("splitAppointments", () => {
  it("puts open visits from today on in upcoming, soonest first, and the rest in history", () => {
    const items = [
      { id: "next-month", status: "SCHEDULED", startsAt: at(30, 9) },
      { id: "this-morning-waiting", status: "ARRIVED", startsAt: at(15, 9) },
      { id: "yesterday-done", status: "DONE", startsAt: at(14, 10) },
      { id: "today-cancelled", status: "CANCELLED", startsAt: at(15, 16) },
      { id: "old-never-closed", status: "SCHEDULED", startsAt: at(1, 10) },
    ];
    const { upcoming, past } = splitAppointments(items, now);
    expect(upcoming.map((a) => a.id)).toEqual(["this-morning-waiting", "next-month"]);
    expect(past.map((a) => a.id)).toEqual([
      "yesterday-done",
      "today-cancelled",
      "old-never-closed",
    ]);
  });
});
