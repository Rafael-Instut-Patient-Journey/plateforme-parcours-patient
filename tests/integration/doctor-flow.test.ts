import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import {
  callNextPatient,
  callPatient,
  checkIn,
  finishConsultation,
} from "@/modules/appointments/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { addMeasure, addNote, listMeasures, listNotes } from "@/modules/clinical/service";
import { listPatients } from "@/modules/patients/service";
import { getWaitingRoom } from "@/modules/waiting-room/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { demoPatientVisitToday, resetDatabase, todayRange } from "./helpers";

beforeAll(resetDatabase);

describe("doctor: call the next patient", () => {
  it("says so when nobody is waiting for this doctor", async () => {
    await expect(callNextPatient(doctorMorel)).rejects.toThrow(BusinessError);
  });

  it("calls the patient who just arrived and updates the shared waiting room", async () => {
    const visit = await demoPatientVisitToday();
    await checkIn(secretary, visit.id);
    const called = await callNextPatient(doctorMorel);
    expect(called.patientId).toBe("pat_001");

    const room = await getWaitingRoom(secretary);
    expect(room.waiting.some((w) => w.patientId === "pat_001")).toBe(false);
    expect(room.inConsultation.find((c) => c.patientId === "pat_001")?.doctorId).toBe(
      doctorMorel.id,
    );
  });

  it("refuses call-next to the secretariat and to patients", async () => {
    await expect(callNextPatient(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(callNextPatient(patientCamille)).rejects.toThrow(AccessDeniedError);
  });

  it("does not call a patient while the doctor is already in consultation", async () => {
    // Dr Besson starts the day with a consultation in progress and a patient waiting.
    const waiting = await db.appointment.findFirstOrThrow({
      where: { doctorId: doctorBesson.id, status: "ARRIVED", startsAt: todayRange() },
    });
    await expect(callPatient(secretary, waiting.id)).rejects.toThrow(ConflictError);
    await expect(callNextPatient(doctorBesson)).rejects.toThrow(ConflictError);
  });

  it("lets the doctor finish their own consultation only", async () => {
    const visit = await demoPatientVisitToday();
    await expect(finishConsultation(doctorBesson, visit.id)).rejects.toThrow(NotFoundError);
    await finishConsultation(doctorMorel, visit.id);
  });
});

describe("clinical data access", () => {
  it("lets the doctor record a measure and a note for their patient", async () => {
    await addMeasure(doctorMorel, "pat_001", { type: "FATIGUE", value: "3" });
    const visit = await demoPatientVisitToday();
    await addNote(doctorMorel, "pat_001", {
      content: "Fatigue en nette diminution.",
      appointmentId: visit.id,
    });
    const measures = await listMeasures(doctorMorel, "pat_001");
    expect(measures.at(-1)).toMatchObject({ type: "FATIGUE", value: 3, unit: "/10" });
    const notes = await listNotes(doctorMorel, "pat_001");
    expect(notes[0].content).toBe("Fatigue en nette diminution.");
  });

  it("refuses clinical data to the secretariat (minimisation)", async () => {
    await expect(listMeasures(secretary, "pat_001")).rejects.toThrow(AccessDeniedError);
    await expect(listNotes(secretary, "pat_001")).rejects.toThrow(AccessDeniedError);
    await expect(addMeasure(secretary, "pat_001", { type: "WEIGHT", value: "60" })).rejects.toThrow(
      AccessDeniedError,
    );
  });

  it("refuses a doctor writing into another doctor's patient file", async () => {
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id))!;
    await expect(
      addMeasure(doctorBesson, outsider.id, { type: "WEIGHT", value: "60" }),
    ).rejects.toThrow(NotFoundError);
    await expect(listNotes(doctorBesson, outsider.id)).rejects.toThrow(NotFoundError);
  });

  it("lets a patient read their own measures but not their notes nor another file", async () => {
    const own = await listMeasures(patientCamille, "pat_001");
    expect(own.length).toBeGreaterThan(0);
    await expect(listMeasures(patientCamille, "pat_002")).rejects.toThrow(AccessDeniedError);
    await expect(listNotes(patientCamille, "pat_001")).rejects.toThrow(AccessDeniedError);
    await expect(
      addMeasure(patientCamille, "pat_001", { type: "WEIGHT", value: "60" }),
    ).rejects.toThrow(AccessDeniedError);
  });

  it("refuses a note linked to another patient's appointment", async () => {
    const other = await db.appointment.findFirstOrThrow({
      where: { doctorId: doctorMorel.id, NOT: { patientId: "pat_001" } },
    });
    await expect(
      addNote(doctorMorel, "pat_001", { content: "Note test", appointmentId: other.id }),
    ).rejects.toThrow(BusinessError);
  });
});
