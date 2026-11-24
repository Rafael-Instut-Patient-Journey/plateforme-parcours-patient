import type { Institute } from "@/generated/prisma/enums";

/**
 * The patient fields other modules may read for display (module contract):
 * other modules include this selection instead of reading patient columns.
 */
export const patientSummarySelect = {
  id: true,
  firstName: true,
  lastName: true,
  institute: true,
} as const;

export type PatientSummary = {
  id: string;
  firstName: string;
  lastName: string;
  institute: Institute;
};

export function patientFullName(patient: { firstName: string; lastName: string }): string {
  return `${patient.firstName} ${patient.lastName}`;
}

/** Fields used by the dashboard to attribute aggregates (never names). */
export const patientAttributionSelect = {
  institute: true,
} as const;
