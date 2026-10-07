import { describe, expect, it } from "vitest";
import { buildWaitingRoomView, type VisitInput } from "@/modules/waiting-room/build-view";
import { doctorBesson, doctorMorel, secretary } from "../../support/users";

const now = new Date("2026-10-07T10:00:00");
const at = (hh: number, mm: number) =>
  new Date(`2026-10-07T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`);

function visit(overrides: Partial<VisitInput> & Pick<VisitInput, "id" | "status">): VisitInput {
  return {
    startsAt: at(9, 30),
    motive: "Consultation de suivi",
    arrivedAt: null,
    calledAt: null,
    startedAt: null,
    doctorId: doctorMorel.id,
    patient: {
      id: `p_${overrides.id}`,
      firstName: "Alex",
      lastName: overrides.id,
      institute: "RAFAEL",
    },
    doctor: { id: overrides.doctorId ?? doctorMorel.id, name: "Dr" },
    ...overrides,
  };
}

const visits: VisitInput[] = [
  visit({ id: "late", status: "ARRIVED", arrivedAt: at(9, 50) }),
  visit({ id: "early", status: "ARRIVED", arrivedAt: at(9, 40), doctorId: doctorBesson.id }),
  visit({
    id: "inside",
    status: "IN_CONSULTATION",
    arrivedAt: at(9, 0),
    calledAt: at(9, 20),
    startedAt: at(9, 20),
  }),
  visit({
    id: "done",
    status: "DONE",
    arrivedAt: at(8, 30),
    calledAt: at(8, 40),
    startedAt: at(8, 40),
  }),
];

describe("buildWaitingRoomView", () => {
  it("orders waiting patients by arrival time", () => {
    const view = buildWaitingRoomView(visits, secretary, now);
    expect(view.waiting.map((w) => w.appointmentId)).toEqual(["early", "late"]);
    expect(view.inConsultation.map((c) => c.appointmentId)).toEqual(["inside"]);
  });

  it("lets a doctor call only their own patients", () => {
    const view = buildWaitingRoomView(visits, doctorMorel, now);
    expect(view.waiting.find((w) => w.appointmentId === "late")?.canCall).toBe(true);
    expect(view.waiting.find((w) => w.appointmentId === "early")?.canCall).toBe(false);
  });

  it("lets the secretariat call and finish any visit", () => {
    const view = buildWaitingRoomView(visits, secretary, now);
    expect(view.waiting.every((w) => w.canCall)).toBe(true);
    expect(view.inConsultation.every((c) => c.canFinish)).toBe(true);
  });

  it("computes today's average wait (called − arrived) and the longest current wait", () => {
    const view = buildWaitingRoomView(visits, secretary, now);
    // (20 + 10) / 2 = 15 min; longest current wait: arrived 9:40 → 20 min at 10:00.
    expect(view.stats.averageWaitTodayMinutes).toBe(15);
    expect(view.stats.longestCurrentWaitMinutes).toBe(20);
    expect(view.stats.seenToday).toBe(2);
    expect(view.stats.waitingCount).toBe(2);
  });

  it("returns null indicators on an empty day", () => {
    const view = buildWaitingRoomView([], secretary, now);
    expect(view.stats.averageWaitTodayMinutes).toBeNull();
    expect(view.stats.longestCurrentWaitMinutes).toBeNull();
  });
});
