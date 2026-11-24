import type { Prisma } from "@/generated/prisma/client";
import { AccessDeniedError } from "@/modules/auth/errors";
import type { CurrentUser } from "@/modules/auth/types";

/**
 * RBAC layer 3 for patient rows (PLAN.md §14.2):
 * - secretariat and coordination: every patient (the three institutes);
 * - soignant: the patients of their care team only;
 * - patient: their own row only, whatever id is requested.
 */
export function patientScope(
  user: CurrentUser,
  careTeamPatientIds: readonly string[] = [],
): Prisma.PatientWhereInput {
  switch (user.role) {
    case "SECRETARIAT":
    case "COORDINATION":
      return {};
    case "SOIGNANT":
      return { id: { in: [...careTeamPatientIds] } };
    case "PATIENT":
      if (!user.patientId) throw new AccessDeniedError();
      return { id: user.patientId };
  }
}
