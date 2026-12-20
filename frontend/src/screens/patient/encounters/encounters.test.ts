import { describe, expect, it } from "vitest";

import { daysUntil, groupByDay, toEncounters } from "./encounters";

const APPOINTMENT = {
  id: "a1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u2",
  professional_name: "Sam Exemple",
  starts_at: "2030-01-10T09:30:00Z",
  ends_at: "2030-01-10T10:15:00Z",
  kind: "on_site" as const,
  status: "scheduled" as const,
  patient_can_change: false,
};
const SESSION = {
  id: "g1",
  professional_id: "u1",
  professional_name: "Jordan Coach",
  title: "Yoga",
  starts_at: "2030-01-09T17:00:00Z",
  ends_at: "2030-01-09T18:00:00Z",
  capacity: 12,
  enrolled: 5,
  status: "scheduled" as const,
};

describe("encounters", () => {
  it("merges appointments and classes, earliest first, titling an appointment by its discipline", () => {
    const sophrology = {
      ...APPOINTMENT,
      id: "a2",
      starts_at: "2030-01-11T09:30:00Z",
      professional_discipline: "Sophrologie",
    };

    const list = toEncounters([sophrology, APPOINTMENT], [SESSION]);

    expect(list.map((e) => [e.id, e.kind, e.title])).toEqual([
      ["g1", "group", "Yoga"],
      ["a1", "individual", null],
      ["a2", "individual", "Sophrologie"],
    ]);
  });

  it("keeps whether an appointment is on site or by phone; classes are on site", () => {
    const list = toEncounters([{ ...APPOINTMENT, kind: "phone" }], [SESSION]);

    expect(list.map((e) => [e.id, e.mode])).toEqual([
      ["g1", "on_site"],
      ["a1", "phone"],
    ]);
  });

  it("counts days on the Institute's calendar", () => {
    expect(daysUntil("2030-01-10T22:30:00Z", "2030-01-10")).toBe(0);
    expect(daysUntil("2030-01-10T23:30:00Z", "2030-01-10")).toBe(1);
    expect(daysUntil("2030-01-14T09:00:00Z", "2030-01-10")).toBe(4);
  });

  it("groups by the Institute's day", () => {
    const days = groupByDay(toEncounters([APPOINTMENT, { ...APPOINTMENT, id: "a2" }], [SESSION]));

    expect(days.map(([day, items]) => [day, items.length])).toEqual([
      ["2030-01-09", 1],
      ["2030-01-10", 2],
    ]);
  });
});
