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
import { MEASURE_META, measureInputSchema, noteInputSchema, type MeasurePoint } from "./measures";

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

export async function listMeasures(user: CurrentUser, patientId: string): Promise<MeasurePoint[]> {
  await assertCanReadMeasures(user, patientId);
  const rows = await db.measure.findMany({
    where: { patientId },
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

/**
 * Consultation reports of a patient. A soignant sees the reports of the other
 * members of the care team only if the patient consented to sharing in the
 * charter (PLAN.md §14.2); otherwise only their own. Coordination sees all.
 */
export async function listNotes(user: CurrentUser, patientId: string) {
  assertCan(user, "clinical:read");
  await assertPatientInScope(user, patientId);
  const shared = user.role !== "SOIGNANT" || (await consentsOf(patientId)).sharing;
  return db.consultationNote.findMany({
    where: { patientId, ...(shared ? {} : { doctorId: user.id }) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      content: true,
      createdAt: true,
      appointmentId: true,
      doctor: { select: { id: true, name: true } },
    },
  });
}

export async function addNote(user: CurrentUser, patientId: string, raw: unknown) {
  assertCan(user, "clinical:write");
  await assertPatientInScope(user, patientId, { active: true });
  const input = noteInputSchema.parse(raw);
  if (input.appointmentId && !(await appointmentBelongsTo(input.appointmentId, patientId))) {
    throw new BusinessError("Rendez-vous introuvable pour ce patient");
  }
  const created = await db.consultationNote.create({
    data: {
      patientId,
      doctorId: user.id,
      appointmentId: input.appointmentId ?? null,
      content: input.content,
    },
    select: { id: true },
  });
  await recordAudit(user, "NOTE_CREATE", "Patient", patientId);
  return created;
}
