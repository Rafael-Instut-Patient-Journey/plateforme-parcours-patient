import "server-only";
import { db } from "@/lib/db";
import { BusinessError } from "@/lib/errors";
import { appointmentBelongsTo } from "@/modules/appointments/queries";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { consentsOf } from "@/modules/charter/service";
import { assertPatientInScope } from "@/modules/patients/service";
import type { Prisma } from "@/generated/prisma/client";
import type { MeasureType } from "@/generated/prisma/enums";
import { disciplineOf } from "@/modules/auth/service";
import {
  MEASURE_META,
  MEASURE_TYPES,
  measureInputSchema,
  reportInputSchema,
  type MeasurePoint,
} from "./measures";

/**
 * Clinical data (measures, consultation notes). Read by the patient's care
 * team and the coordination and, for measures only, by the patient. Never by
 * the secretariat (minimisation).
 */
async function assertCanReadMeasures(user: CurrentUser, patientId: string) {
  if (user.role === "PATIENT") {
    assertCan(user, "own-record:read");
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
    return;
  }
  assertCan(user, "clinical:read");
  await assertPatientInScope(user, patientId);
}

/**
 * Reports visible to the user: a soignant sees the reports of the other
 * members of the care team only if the patient consented to sharing in the
 * charter (PLAN.md §14.2); otherwise only their own. Coordination sees all.
 */
async function visibleNotes(
  user: CurrentUser,
  patientId: string,
): Promise<Prisma.ConsultationNoteWhereInput> {
  const shared = user.role !== "SOIGNANT" || (await consentsOf(patientId)).sharing;
  return shared ? {} : { doctorId: user.id };
}

/**
 * Measures and scores of a patient. The patient sees the follow-up measures
 * only (not the normed scores of the reports); a score entered with a report
 * follows the visibility of that report.
 */
export async function listMeasures(user: CurrentUser, patientId: string): Promise<MeasurePoint[]> {
  await assertCanReadMeasures(user, patientId);
  let where: Prisma.MeasureWhereInput = { patientId };
  if (user.role === "PATIENT") {
    where = { patientId, type: { in: MEASURE_TYPES } };
  } else {
    const notes = await visibleNotes(user, patientId);
    if (Object.keys(notes).length > 0) {
      where = { patientId, OR: [{ noteId: null }, { note: notes }] };
    }
  }
  const rows = await db.measure.findMany({
    where,
    orderBy: { measuredAt: "asc" },
    select: {
      id: true,
      type: true,
      value: true,
      value2: true,
      unit: true,
      measuredAt: true,
      author: { select: { name: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    value: row.value,
    value2: row.value2,
    unit: row.unit,
    measuredAt: row.measuredAt.toISOString(),
    authorName: row.author.name,
  }));
}

export async function addMeasure(user: CurrentUser, patientId: string, raw: unknown) {
  assertCan(user, "clinical:write");
  await assertPatientInScope(user, patientId, { active: true });
  const input = measureInputSchema.parse(raw);
  const created = await db.measure.create({
    data: {
      patientId,
      authorId: user.id,
      type: input.type,
      value: input.value,
      value2: input.value2,
      unit: MEASURE_META[input.type].unit,
      measuredAt: input.measuredAt,
    },
    select: { id: true },
  });
  await recordAudit(user, "MEASURE_CREATE", "Patient", patientId);
  return created;
}

/** Discipline reports of a patient, with the scores entered with each. */
export async function listNotes(user: CurrentUser, patientId: string) {
  assertCan(user, "clinical:read");
  await assertPatientInScope(user, patientId);
  return db.consultationNote.findMany({
    where: { patientId, ...(await visibleNotes(user, patientId)) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      content: true,
      createdAt: true,
      appointmentId: true,
      discipline: true,
      doctor: { select: { id: true, name: true } },
      scores: {
        orderBy: { type: "asc" },
        select: { id: true, type: true, value: true },
      },
    },
  });
}

export type NoteView = Awaited<ReturnType<typeof listNotes>>[number];

/**
 * A report and its normed scores, saved together. The discipline defaults to
 * the author's; the scores are dated with the report.
 */
export async function addNote(user: CurrentUser, patientId: string, raw: unknown) {
  assertCan(user, "clinical:write");
  await assertPatientInScope(user, patientId, { active: true });
  const input = reportInputSchema.parse(raw);
  if (input.appointmentId && !(await appointmentBelongsTo(input.appointmentId, patientId))) {
    throw new BusinessError("Rendez-vous introuvable pour ce patient");
  }
  const discipline = input.discipline ?? (await disciplineOf(user.id));
  const now = new Date();
  const created = await db.consultationNote.create({
    data: {
      patientId,
      doctorId: user.id,
      appointmentId: input.appointmentId,
      discipline,
      content: input.content,
      createdAt: now,
      scores: {
        create: input.scores.map((score) => ({
          patientId,
          authorId: user.id,
          type: score.type,
          value: score.value,
          unit: MEASURE_META[score.type].unit,
          measuredAt: now,
        })),
      },
    },
    select: { id: true },
  });
  await recordAudit(user, "NOTE_CREATE", "Patient", patientId);
  return created;
}

/** Internal, for the research export: first and last value of each measure type. */
export async function measureFirstLast(patientIds: readonly string[], types: MeasureType[]) {
  const rows = await db.measure.findMany({
    where: { patientId: { in: [...patientIds] }, type: { in: types } },
    orderBy: [{ measuredAt: "asc" }, { id: "asc" }],
    select: { patientId: true, type: true, value: true },
  });
  const series = new Map<string, Map<MeasureType, { first: number; last: number }>>();
  for (const row of rows) {
    const byType = series.get(row.patientId) ?? new Map();
    const current = byType.get(row.type);
    byType.set(row.type, { first: current?.first ?? row.value, last: row.value });
    series.set(row.patientId, byType);
  }
  return series;
}
