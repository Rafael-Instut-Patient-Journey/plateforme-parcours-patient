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
