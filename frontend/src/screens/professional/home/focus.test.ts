import { describe, expect, it } from "vitest";

import type { Appointment } from "../../../api/scheduling";
import { focusOf, upNextId } from "./focus";

const TODAY = "2030-01-10";
const appointment = (id: string, start: string, end: string, status: Appointment["status"]) =>
  ({ id, patient_id: `p-${id}`, patient_name: id, starts_at: start, ends_at: end, status }) as Appointment;

describe("focusOf", () => {
  it("puts the consultation in session first, even when it runs past its planned end", () => {
    const now = new Date("2030-01-10T19:20:00Z");
    const list = [
      appointment("done", "2030-01-10T17:00:00Z", "2030-01-10T17:45:00Z", "done"),
      appointment("overrun", "2030-01-10T18:10:00Z", "2030-01-10T18:55:00Z", "in_session"),
      appointment("later", "2030-01-12T09:00:00Z", "2030-01-12T09:45:00Z", "scheduled"),
    ];

    const focus = focusOf(list, now, TODAY);

    expect(focus).toMatchObject({ kind: "current", appointment: { id: "overrun" }, then: { id: "later" } });
    expect(upNextId(focus)).toBe("later");
  });

  it("otherwise shows the next consultation, today or later", () => {
    const now = new Date("2030-01-10T20:00:00Z");
    const list = [
      appointment("done", "2030-01-10T17:00:00Z", "2030-01-10T17:45:00Z", "done"),
      appointment("monday", "2030-01-14T09:00:00Z", "2030-01-14T09:45:00Z", "scheduled"),
    ];

    expect(focusOf(list, now, TODAY)).toMatchObject({ kind: "next", appointment: { id: "monday" } });
  });

  it("says the day is over when today's consultations are all closed and nothing follows", () => {
    const now = new Date("2030-01-10T20:00:00Z");
    const list = [
      appointment("first", "2030-01-10T08:00:00Z", "2030-01-10T08:45:00Z", "done"),
      appointment("last", "2030-01-10T17:00:00Z", "2030-01-10T17:45:00Z", "no_show"),
    ];

    expect(focusOf(list, now, TODAY)).toMatchObject({ kind: "dayDone", last: { id: "last" } });
  });

  it("is empty when nothing took place today and nothing is ahead", () => {
    expect(focusOf([], new Date("2030-01-10T08:00:00Z"), TODAY)).toEqual({ kind: "none" });
  });
});
