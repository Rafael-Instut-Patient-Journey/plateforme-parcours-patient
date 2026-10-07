import type { Prisma } from "@/generated/prisma/client";
import { ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";

/** RBAC layer 3: which appointments a user may see or act on. */
export function appointmentScope(user: CurrentUser): Prisma.AppointmentWhereInput {
  switch (user.role) {
    case "SECRETARIAT":
      return {};
    case "MEDECIN":
      return { doctorId: user.id };
    case "PATIENT":
      return { patientId: ownPatientId(user) };
  }
}
