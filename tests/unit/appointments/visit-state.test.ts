import { describe, expect, it } from "vitest";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import {
  InvalidTransitionError,
  VISIT_TRANSITIONS,
  applyVisitEvent,
  canApply,
  type VisitEvent,
} from "@/modules/appointments/visit-state";

const now = new Date("2026-10-07T10:00:00Z");
const ALL: AppointmentStatus[] = [
  "SCHEDULED",
  "ARRIVED",
  "IN_CONSULTATION",
  "DONE",
  "NO_SHOW",
  "CANCELLED",
];

describe("visit state machine", () => {
  it("follows the nominal path and stamps each step", () => {
    expect(applyVisitEvent("SCHEDULED", "CHECK_IN", now)).toEqual({
      status: "ARRIVED",
      arrivedAt: now,
    });
    expect(applyVisitEvent("ARRIVED", "CALL", now)).toEqual({
      status: "IN_CONSULTATION",
      calledAt: now,
      startedAt: now,
    });
    expect(applyVisitEvent("IN_CONSULTATION", "FINISH", now)).toEqual({
      status: "DONE",
      endedAt: now,
    });
  });

  it("clears the arrival time when a check-in is undone", () => {
    expect(applyVisitEvent("ARRIVED", "UNDO_CHECK_IN", now)).toEqual({
      status: "SCHEDULED",
      arrivedAt: null,
    });
  });

  it("can mark a scheduled visit as no-show or cancel it", () => {
    expect(applyVisitEvent("SCHEDULED", "NO_SHOW", now).status).toBe("NO_SHOW");
    expect(applyVisitEvent("SCHEDULED", "CANCEL", now).status).toBe("CANCELLED");
    expect(applyVisitEvent("ARRIVED", "CANCEL", now).status).toBe("CANCELLED");
  });

  it("refuses every transition that is not in the table", () => {
    for (const event of Object.keys(VISIT_TRANSITIONS) as VisitEvent[]) {
      for (const status of ALL) {
        if (VISIT_TRANSITIONS[event].from.includes(status)) continue;
        expect(canApply(status, event)).toBe(false);
        expect(() => applyVisitEvent(status, event, now)).toThrow(InvalidTransitionError);
      }
    }
  });

  it("never calls the same patient twice nor reopens a finished visit", () => {
    expect(canApply("IN_CONSULTATION", "CALL")).toBe(false);
    expect(canApply("DONE", "CHECK_IN")).toBe(false);
    expect(canApply("DONE", "FINISH")).toBe(false);
    expect(canApply("CANCELLED", "CHECK_IN")).toBe(false);
  });
});
