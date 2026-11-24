import type { Metadata } from "next";
import { ClinicalPatientFile } from "@/components/patients/clinical-patient-file";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Fiche patient" };

export default async function CoordinationPatientPage({
  params,
}: PageProps<"/coordination/patients/[id]">) {
  const user = await requireRole("COORDINATION");
  const { id } = await params;
  return (
    <ClinicalPatientFile user={user} patientId={id} basePath="/coordination" backLabel="Patients" />
  );
}
