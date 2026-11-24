import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PatientForm } from "@/components/patients/patient-form";
import { patientFormValues } from "@/components/patients/patient-form-values";
import { requireRole } from "@/modules/auth/session";
import { getPatient } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Modifier la fiche" };

export default async function DoctorEditPatientPage({
  params,
}: PageProps<"/soignant/patients/[id]/modifier">) {
  const user = await requireRole("SOIGNANT");
  const { id } = await params;
  const patient = await getPatient(user, id);
  if (!patient) notFound();

  return (
    <>
      <PageHeader
        title={`Modifier — ${patient.firstName} ${patient.lastName}`}
        description="La coordinatrice référente et l'archivage sont gérés par la coordination et le secrétariat."
      />
      <div className="bg-card rounded-xl border p-6">
        <PatientForm
          coordinators={[]}
          canChooseCoordinator={false}
          patientId={patient.id}
          redirectTo={`/soignant/patients/${patient.id}`}
          defaultValues={patientFormValues(patient)}
        />
      </div>
    </>
  );
}
