import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PatientReport } from "@/components/reports/patient-report";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { toDateParam } from "@/lib/dates";
import { requireRole } from "@/modules/auth/session";
import { getPatient } from "@/modules/patients/service";
import { getPatientReport } from "@/modules/reports/service";

/**
 * The title becomes the default file name of « Enregistrer au format PDF ».
 * It only reads the (scoped) identity: metadata can be resolved by a prefetch,
 * which must never count as an audited report edition.
 */
export async function generateMetadata({
  params,
}: PageProps<"/coordination/patients/[id]/rapport">): Promise<Metadata> {
  const user = await requireRole("COORDINATION");
  const patient = await getPatient(user, (await params).id);
  if (!patient) return { title: "Rapport patient" };
  return {
    title: {
      absolute: `Rapport de suivi - ${patient.lastName.toUpperCase()} ${patient.firstName} - ${toDateParam(new Date())}`,
    },
  };
}

export default async function CoordinationReportPage({
  params,
}: PageProps<"/coordination/patients/[id]/rapport">) {
  const user = await requireRole("COORDINATION");
  const { id } = await params;
  // Out-of-scope ids get the same answer as unknown ids (no information leak).
  const report = await getPatientReport(user, id);
  if (!report) notFound();

  return (
    <>
      <ReportToolbar backHref={`/coordination/patients/${id}`} backLabel="Retour à la fiche" />
      <PatientReport report={report} />
    </>
  );
}
