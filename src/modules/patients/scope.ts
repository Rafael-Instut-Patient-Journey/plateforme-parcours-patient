import type { Prisma } from "@/generated/prisma/client";
import { AccessDeniedError } from "@/modules/auth/errors";
import type { CurrentUser } from "@/modules/auth/types";

/**
 * RBAC layer 3 for patient rows (PLAN.md §5):
 * - secretariat: every patient;
 * - doctor: "their" patients = primary doctor, or seen at least once in an appointment;
 * - patient: their own row only, whatever id is requested.
 */
export function patientScope(
  user: CurrentUser,
  doctorSeenPatientIds: readonly string[] = [],
): Prisma.PatientWhereInput {
  switch (user.role) {
    case "SECRETARIAT":
      return {};
    case "MEDECIN":
      return {
        OR: [{ primaryDoctorId: user.id }, { id: { in: [...doctorSeenPatientIds] } }],
      };
    case "PATIENT":
      if (!user.patientId) throw new AccessDeniedError();
      return { id: user.patientId };
  }
}
