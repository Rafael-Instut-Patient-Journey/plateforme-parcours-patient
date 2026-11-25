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

export type PatientAttendance = {
  consecutiveNoShows: number;
  lastVisitAt: Date | null;
  hasUpcoming: boolean;
  /** Date of the latest absence counted in the streak. */
  lastNoShowAt: Date | null;
};

/**
 * Attendance facts per patient, for the follow-up module (recall priority,
 * lost to follow-up). Cancellations with notice do not break nor extend a
 * streak of absences; only an attended visit resets it.
 */
export async function attendanceFacts(
  patientIds: readonly string[],
  now: Date,
): Promise<Map<string, PatientAttendance>> {
  const rows = await db.appointment.findMany({
    where: { patientId: { in: [...patientIds] } },
    orderBy: { startsAt: "desc" },
    select: { patientId: true, startsAt: true, status: true },
  });
  const facts = new Map<string, PatientAttendance>();
  for (const id of patientIds) {
    facts.set(id, {
      consecutiveNoShows: 0,
      lastVisitAt: null,
      hasUpcoming: false,
      lastNoShowAt: null,
    });
  }
  const streakOpen = new Map<string, boolean>(patientIds.map((id) => [id, true]));
  for (const row of rows) {
    const f = facts.get(row.patientId)!;
    if (row.startsAt >= now) {
      if (row.status === "SCHEDULED" || row.status === "ARRIVED") f.hasUpcoming = true;
      continue;
    }
    if (row.status === "DONE" || row.status === "IN_CONSULTATION") {
      if (!f.lastVisitAt) f.lastVisitAt = row.startsAt;
      streakOpen.set(row.patientId, false);
    } else if (row.status === "NO_SHOW" && streakOpen.get(row.patientId)) {
      f.consecutiveNoShows += 1;
      if (!f.lastNoShowAt) f.lastNoShowAt = row.startsAt;
    } else if (row.status === "SCHEDULED" || row.status === "ARRIVED") {
      // Still open today (not yet held): counts as upcoming.
      f.hasUpcoming = true;
    }
  }
  return facts;
}

/** Internal, for the research export: attended visits and absences per patient. */
export async function attendanceCounts(patientIds: readonly string[]) {
  const rows = await db.appointment.groupBy({
    by: ["patientId", "status"],
    where: { patientId: { in: [...patientIds] }, status: { in: ["DONE", "NO_SHOW"] } },
    _count: true,
  });
  const counts = new Map<string, { done: number; noShow: number }>();
  for (const id of patientIds) counts.set(id, { done: 0, noShow: 0 });
  for (const row of rows) {
    const entry = counts.get(row.patientId)!;
    if (row.status === "DONE") entry.done = row._count;
    else entry.noShow = row._count;
  }
  return counts;
}

/** Internal, for the pathway indicators: visits since a date, with the practitioner's discipline. */
export async function visitFacts(since: Date) {
  const rows = await db.appointment.findMany({
    where: { startsAt: { gte: since } },
    select: { startsAt: true, status: true, doctor: { select: { discipline: true } } },
  });
  return rows.map((r) => ({
    startsAt: r.startsAt,
    status: r.status,
    discipline: r.doctor.discipline,
  }));
}
