import "server-only";
import { db } from "@/lib/db";

/**
 * Internal, called when an appointment is marked as a no-show: asks the
 * practitioner to confirm the patient is still in the pathway.
 */
export async function createAbsenceCheck(
  appointmentId: string,
  patientId: string,
  assigneeId: string,
): Promise<void> {
  await db.absenceCheck.createMany({
    data: [{ appointmentId, patientId, assigneeId }],
    skipDuplicates: true,
  });
}

/** Internal, for the pathway indicators: when each recall was opened and closed. */
export async function recallFacts() {
  return db.recallEntry.findMany({ select: { createdAt: true, resolvedAt: true } });
}
