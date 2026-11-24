import "server-only";
import { listPatientAppointments } from "@/modules/appointments/service";
import { splitAppointments } from "@/modules/appointments/timeline";
import { recordAudit } from "@/modules/audit/service";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { listMeasures, listNotes } from "@/modules/clinical/service";
import { getPatientPathway } from "@/modules/pathways/service";
import { getPatient } from "@/modules/patients/service";
import { listPatientAssignments, listPatientResponses } from "@/modules/questionnaires/service";
import { responseHighlights, summarizeMeasures } from "./summary";

/**
 * Everything the platform holds about one patient, for the printable report.
 * Doctors only (it contains clinical data), within their own patients: each
 * source service applies its own rights, and the report is audited once.
 * Returns null when the patient is unknown or outside the doctor's scope.
 */
export async function getPatientReport(user: CurrentUser, patientId: string, now = new Date()) {
  assertCan(user, "clinical:read");
  const patient = await getPatient(user, patientId);
  if (!patient) return null;

  const [appointments, measures, notes, assignments, responses, pathway] = await Promise.all([
    listPatientAppointments(user, patient.id),
    listMeasures(user, patient.id),
    listNotes(user, patient.id),
    listPatientAssignments(user, patient.id),
    listPatientResponses(user, patient.id),
    getPatientPathway(user, patient.id, now),
  ]);
  await recordAudit(user, "PATIENT_REPORT", "Patient", patient.id);

  const { upcoming, past } = splitAppointments(appointments, now);
  const done = past.filter((a) => a.status === "DONE");

  return {
    generatedAt: now,
    authorName: user.name,
    patient,
    pathway,
    appointments: { upcoming, past },
    measures: { newestFirst: [...measures].reverse(), summaries: summarizeMeasures(measures) },
    notes,
    assignments,
    responses,
    highlights: responseHighlights(responses),
    stats: {
      consultations: done.length,
      lastConsultation: done[0] ?? null,
      nextAppointment: upcoming[0] ?? null,
      missed: past.filter((a) => a.status === "NO_SHOW").length,
      questionnairesSent: assignments.length,
      questionnairesCompleted: assignments.filter((a) => a.status === "COMPLETED").length,
    },
  };
}

export type PatientReport = NonNullable<Awaited<ReturnType<typeof getPatientReport>>>;
