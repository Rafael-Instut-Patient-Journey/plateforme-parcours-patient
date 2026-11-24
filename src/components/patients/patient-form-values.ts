import type { PatientDetail } from "@/modules/patients/service";
import type { PatientInput } from "@/modules/patients/schemas";

/** Pre-fills the patient form from a stored record. */
export function patientFormValues(patient: PatientDetail): PatientInput {
  return {
    firstName: patient.firstName,
    lastName: patient.lastName,
    birthDate: patient.birthDate.toISOString().slice(0, 10),
    phone: patient.phone,
    email: patient.email,
    institute: patient.institute,
    coordinatorId: patient.coordinatorId,
    emergencyContactName: patient.emergencyContactName ?? "",
    emergencyContactRelation: patient.emergencyContactRelation ?? "",
    emergencyContactPhone: patient.emergencyContactPhone ?? "",
  };
}
