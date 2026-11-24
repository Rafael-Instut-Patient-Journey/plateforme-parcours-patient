import "server-only";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import { isSoignant } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";
import { assertPatientInScope } from "@/modules/patients/service";

const memberSelect = {
  id: true,
  addedAt: true,
  user: { select: { id: true, name: true, role: true, discipline: true, specialty: true } },
} as const;

/**
 * The patient's care team (PLAN.md §14.1): the soignants who follow them.
 * The patient sees their own team; staff see the team of a patient in scope.
 */
export async function listCareTeam(user: CurrentUser, patientId: string) {
  if (user.role === "PATIENT") {
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
  } else {
    assertCan(user, "care-team:read");
    await assertPatientInScope(user, patientId);
  }
  return db.careTeamMember.findMany({
    where: { patientId },
    select: memberSelect,
    orderBy: [{ user: { discipline: "asc" } }, { user: { name: "asc" } }],
  });
}

export type CareTeamMemberView = Awaited<ReturnType<typeof listCareTeam>>[number];

export async function addCareTeamMember(user: CurrentUser, patientId: string, userId: string) {
  assertCan(user, "care-team:manage");
  await assertPatientInScope(user, patientId, { active: true });
  if (!(await isSoignant(userId))) {
    throw new BusinessError("Seul un soignant peut rejoindre l'équipe de soin.");
  }
  const existing = await db.careTeamMember.count({ where: { patientId, userId } });
  if (existing > 0) throw new ConflictError("Ce soignant fait déjà partie de l'équipe de soin.");
  await db.careTeamMember.create({ data: { patientId, userId, addedById: user.id } });
  await recordAudit(user, "CARE_TEAM_ADD", "Patient", patientId);
}

export async function removeCareTeamMember(user: CurrentUser, patientId: string, userId: string) {
  assertCan(user, "care-team:manage");
  await assertPatientInScope(user, patientId);
  const { count } = await db.careTeamMember.deleteMany({ where: { patientId, userId } });
  if (count === 0) throw new NotFoundError("Ce soignant ne fait pas partie de l'équipe de soin.");
  await recordAudit(user, "CARE_TEAM_REMOVE", "Patient", patientId);
}
