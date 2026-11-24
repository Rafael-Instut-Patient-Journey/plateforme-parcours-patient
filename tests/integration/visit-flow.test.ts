import { db } from "@/lib/db";
import { beforeAll, describe, expect, it } from "vitest";
import { toDateParam } from "@/lib/dates";
import { ConflictError, NotFoundError } from "@/lib/errors";
import {
  callPatient,
  checkIn,
  createAppointment,
  finishConsultation,
  listDayAppointments,
  reassignDoctor,
  undoCheckIn,
} from "@/modules/appointments/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { getWaitingRoom } from "@/modules/waiting-room/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { demoPatientVisitToday, resetDatabase } from "./helpers";

beforeAll(resetDatabase);

describe("demo scenario: check-in → waiting room → call → finish", () => {
  it("starts with 2 or 3 patients already waiting", async () => {
    const room = await getWaitingRoom(secretary);
    expect(room.waiting.length).toBeGreaterThanOrEqual(2);
    expect(room.waiting.length).toBeLessThanOrEqual(3);
  });

  it("refuses check-in to doctors and patients", async () => {
    const visit = await demoPatientVisitToday();
    await expect(checkIn(doctorMorel, visit.id)).rejects.toThrow(AccessDeniedError);
    await expect(checkIn(patientCamille, visit.id)).rejects.toThrow(AccessDeniedError);
  });

  it("shows a checked-in patient in the waiting room, last in line", async () => {
    const visit = await demoPatientVisitToday();
    await checkIn(secretary, visit.id);
    const room = await getWaitingRoom(secretary);
    expect(room.waiting.at(-1)?.patientId).toBe("pat_001");
    expect(room.waiting.at(-1)?.canCall).toBe(true);
  });

  it("refuses a second check-in of the same visit", async () => {
    const visit = await demoPatientVisitToday();
    await expect(checkIn(secretary, visit.id)).rejects.toThrow(ConflictError);
  });

  it("does not let another doctor call this patient", async () => {
    const visit = await demoPatientVisitToday();
    const room = await getWaitingRoom(doctorBesson);
    expect(room.waiting.find((w) => w.appointmentId === visit.id)?.canCall).toBe(false);
    await expect(callPatient(doctorBesson, visit.id)).rejects.toThrow(NotFoundError);
    await expect(callPatient(patientCamille, visit.id)).rejects.toThrow(AccessDeniedError);
  });

  it("lets the doctor call the patient once, then finish the consultation", async () => {
    const visit = await demoPatientVisitToday();
    await callPatient(doctorMorel, visit.id);
    await expect(callPatient(doctorMorel, visit.id)).rejects.toThrow(ConflictError);

    const room = await getWaitingRoom(secretary);
    expect(room.waiting.some((w) => w.appointmentId === visit.id)).toBe(false);
    expect(room.inConsultation.some((c) => c.appointmentId === visit.id)).toBe(true);

    await finishConsultation(doctorMorel, visit.id);
    const done = await demoPatientVisitToday();
    expect(done.status).toBe("DONE");
    expect(done.arrivedAt!.getTime()).toBeLessThanOrEqual(done.calledAt!.getTime());
    expect(done.endedAt).not.toBeNull();
  });
});

describe("agenda management", () => {
  it("scopes the day agenda per role", async () => {
    const range = {
      start: new Date(new Date().setHours(0, 0, 0, 0)),
      end: new Date(Date.now() + 86_400_000),
    };
    const all = await listDayAppointments(secretary, range);
    const mine = await listDayAppointments(doctorMorel, range);
    expect(mine.length).toBeLessThan(all.length);
    expect(mine.every((a) => a.doctor.id === doctorMorel.id)).toBe(true);
    const own = await listDayAppointments(patientCamille, range);
    expect(own.every((a) => a.patient.id === "pat_001")).toBe(true);
  });

  it("creates an appointment, then supports undo check-in and reassignment", async () => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    const { id } = await createAppointment(secretary, {
      patientId: "pat_002",
      doctorId: doctorMorel.id,
      date: toDateParam(tomorrow),
      time: "10:30",
      motive: "Consultation de suivi",
    });
    await checkIn(secretary, id);
    await undoCheckIn(secretary, id);
    await reassignDoctor(secretary, id, doctorBesson.id);
    await expect(reassignDoctor(doctorMorel, id, doctorMorel.id)).rejects.toThrow(
      AccessDeniedError,
    );
  });

  it("lets a soignant book in their own agenda, for their care team only", async () => {
    const mine = await db.careTeamMember.findFirstOrThrow({
      where: { userId: doctorMorel.id },
      select: { patientId: true },
    });
    const outsider = await db.patient.findFirstOrThrow({
      where: { archivedAt: null, careTeam: { none: { userId: doctorMorel.id } } },
      select: { id: true },
    });
    const input = {
      patientId: mine.patientId,
      doctorId: doctorMorel.id,
      date: toDateParam(new Date(Date.now() + 3 * 86_400_000)),
      time: "17:00",
      motive: "Consultation de suivi",
      mode: "TELEPHONE" as const,
    };
    const { id } = await createAppointment(doctorMorel, input);
    expect(await db.appointment.findUniqueOrThrow({ where: { id } })).toMatchObject({
      doctorId: doctorMorel.id,
      mode: "TELEPHONE",
    });
    // Not in a colleague's agenda, not for a patient outside the care team.
    await expect(
      createAppointment(doctorMorel, { ...input, doctorId: "usr_doc_besson" }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      createAppointment(doctorMorel, { ...input, patientId: outsider.id }),
    ).rejects.toThrow("Patient introuvable");
    await expect(createAppointment(patientCamille, input)).rejects.toThrow(AccessDeniedError);
  });
});
