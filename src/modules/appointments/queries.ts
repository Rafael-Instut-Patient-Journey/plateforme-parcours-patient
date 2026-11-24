import "server-only";
import type { Discipline, Institute } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { patientAttributionSelect } from "@/modules/patients/selects";

/** Internal check before linking a record (note, questionnaire) to an appointment. */
export async function appointmentBelongsTo(appointmentId: string, patientId: string) {
  const count = await db.appointment.count({ where: { id: appointmentId, patientId } });
  return count === 1;
}

export type WaitFact = {
  institute: Institute;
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

/**
 * Disciplines in which each patient has a booked or held appointment since a
 * date (pathways module: first appointments still to schedule after the HDJ).
 */
export async function bookedDisciplines(
  patientIds: readonly string[],
  since: Date,
): Promise<Map<string, Set<Discipline>>> {
  const rows = await db.appointment.findMany({
    where: {
      patientId: { in: [...patientIds] },
      startsAt: { gte: since },
      status: { in: ["SCHEDULED", "ARRIVED", "IN_CONSULTATION", "DONE"] },
    },
    select: { patientId: true, doctor: { select: { discipline: true } } },
  });
  const byPatient = new Map<string, Set<Discipline>>();
  for (const row of rows) {
    if (!row.doctor.discipline) continue;
    const set = byPatient.get(row.patientId) ?? new Set<Discipline>();
    set.add(row.doctor.discipline);
    byPatient.set(row.patientId, set);
  }
  return byPatient;
}
