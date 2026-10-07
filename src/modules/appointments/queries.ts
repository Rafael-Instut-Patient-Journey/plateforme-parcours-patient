import "server-only";
import { db } from "@/lib/db";
import { patientAttributionSelect } from "@/modules/patients/selects";

/**
 * Internal read used by the patients module to scope a doctor's patients.
 * Not permission-checked: callers are services that already checked access.
 */
export async function patientIdsSeenByDoctor(doctorId: string): Promise<string[]> {
  const rows = await db.appointment.findMany({
    where: { doctorId },
    select: { patientId: true },
    distinct: ["patientId"],
  });
  return rows.map((row) => row.patientId);
}

/** Internal check before linking a record (note, questionnaire) to an appointment. */
export async function appointmentBelongsTo(appointmentId: string, patientId: string) {
  const count = await db.appointment.count({ where: { id: appointmentId, patientId } });
  return count === 1;
}

export type WaitFact = {
  institute: "RAFAEL" | "HARTMANN";
  doctorId: string;
  startsAt: Date;
  waitMinutes: number;
};

/** Completed waits (arrival → call) of a period, for the dashboard. No patient identity. */
export async function waitFacts(range: { from: Date; to: Date }): Promise<WaitFact[]> {
  const rows = await db.appointment.findMany({
    where: {
      startsAt: { gte: range.from, lt: range.to },
      arrivedAt: { not: null },
      calledAt: { not: null },
    },
    select: {
      startsAt: true,
      arrivedAt: true,
      calledAt: true,
      doctorId: true,
      patient: { select: patientAttributionSelect },
    },
  });
  return rows.map((row) => ({
    institute: row.patient.institute,
    doctorId: row.doctorId,
    startsAt: row.startsAt,
    waitMinutes: (row.calledAt!.getTime() - row.arrivedAt!.getTime()) / 60_000,
  }));
}
