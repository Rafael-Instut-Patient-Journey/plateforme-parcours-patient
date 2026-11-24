import "server-only";
import { db } from "@/lib/db";

/**
 * Internal read used by the patients module to scope a soignant's patients
 * (RBAC layer 3). Not permission-checked: callers already checked access.
 */
export async function careTeamPatientIds(userId: string): Promise<string[]> {
  const rows = await db.careTeamMember.findMany({ where: { userId }, select: { patientId: true } });
  return rows.map((row) => row.patientId);
}

/**
 * Internal write: a soignant who receives a patient joins their care team
 * (called when an appointment is booked). Coordinators and unknown ids are ignored.
 */
export async function ensureCareTeamMember(
  patientId: string,
  userId: string,
  addedById: string | null,
): Promise<void> {
  const soignant = await db.user.count({ where: { id: userId, role: "SOIGNANT" } });
  if (soignant === 0) return;
  await db.careTeamMember.createMany({
    data: [{ patientId, userId, addedById }],
    skipDuplicates: true,
  });
}

/** Internal: the care team's soignants with their discipline (pathway display). */
export async function careTeamPractitioners(patientId: string) {
  const rows = await db.careTeamMember.findMany({
    where: { patientId },
    select: { user: { select: { id: true, name: true, discipline: true } } },
  });
  return rows.map((row) => row.user);
}
