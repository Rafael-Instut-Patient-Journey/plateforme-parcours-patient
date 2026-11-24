import type { Prisma } from "@/generated/prisma/client";
import { ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";

/** RBAC layer 3: which appointments a user may see. */
export function appointmentScope(user: CurrentUser): Prisma.AppointmentWhereInput {
  switch (user.role) {
    case "SECRETARIAT":
    case "COORDINATION":
      return {};
    case "SOIGNANT":
      return { doctorId: user.id };
    case "PATIENT":
      return { patientId: ownPatientId(user) };
  }
}

/**
 * Which visits a user may act on (call, finish): the secretariat runs the whole
 * waiting room; a soignant or a coordinator only their own consultations.
 */
export function visitActionScope(user: CurrentUser): Prisma.AppointmentWhereInput {
  switch (user.role) {
    case "SECRETARIAT":
      return {};
    case "SOIGNANT":
    case "COORDINATION":
      return { doctorId: user.id };
    case "PATIENT":
      return { id: "__none__" };
  }
}
