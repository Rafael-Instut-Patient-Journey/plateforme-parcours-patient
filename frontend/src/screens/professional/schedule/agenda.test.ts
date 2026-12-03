import { describe, expect, it } from "vitest";

import type { Appointment, GroupSession } from "../../../api/scheduling";
import { countByDay, nextConsultation, toAgenda, weekDays } from "./agenda";

const appointment = (id: string, start: string, end: string, status: Appointment["status"]) =>
  ({ id, patient_id: "p", patient_name: "Alex Synthetic", starts_at: start, ends_at: end, status }) as Appointment;
const group = (id: string, start: string, status: GroupSession["status"] = "scheduled") =>
  ({ id, title: "Atelier", starts_at: start, ends_at: start, status, capacity: 8, enrolled: 2 }) as GroupSession;

describe("agenda", () => {
  it("merges consultations and group sessions in time order", () => {
    const items = toAgenda(
      [appointment("a", "2030-01-10T10:00:00Z", "2030-01-10T10:45:00Z", "scheduled")],
      [group("g", "2030-01-10T08:00:00Z")],
    );

    expect(items.map((item) => item.id)).toEqual(["g", "a"]);
  });

  it("finds the next consultation, skipping finished and ended ones", () => {
    const now = new Date("2030-01-10T09:00:00Z");
    const list = [
      appointment("done", "2030-01-10T09:00:00Z", "2030-01-10T09:45:00Z", "done"),
      appointment("ended", "2030-01-10T07:00:00Z", "2030-01-10T07:45:00Z", "scheduled"),
      appointment("later", "2030-01-11T09:00:00Z", "2030-01-11T09:45:00Z", "scheduled"),
      appointment("next", "2030-01-10T10:00:00Z", "2030-01-10T10:45:00Z", "scheduled"),
    ];

    expect(nextConsultation(list, now)?.id).toBe("next");
  });

  it("shows the weekend only when something happens on it, and counts active sessions", () => {
    const items = toAgenda(
      [
        appointment("sat", "2030-01-12T09:00:00Z", "2030-01-12T09:45:00Z", "scheduled"),
        appointment("off", "2030-01-10T09:00:00Z", "2030-01-10T09:45:00Z", "cancelled"),
      ],
      [group("g", "2030-01-10T13:00:00Z")],
    );

    expect(weekDays("2030-01-07", items, "2030-01-10")).toEqual([
      "2030-01-07",
      "2030-01-08",
      "2030-01-09",
      "2030-01-10",
      "2030-01-11",
      "2030-01-12",
    ]);
    expect(countByDay(items)).toEqual({ "2030-01-10": 1, "2030-01-12": 1 });
  });
});
