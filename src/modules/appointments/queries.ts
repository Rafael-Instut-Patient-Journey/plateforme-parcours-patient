import "server-only";
import { db } from "@/lib/db";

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
