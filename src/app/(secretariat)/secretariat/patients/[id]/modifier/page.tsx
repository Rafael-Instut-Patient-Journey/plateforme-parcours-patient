import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PatientForm } from "@/components/patients/patient-form";
import { patientFormValues } from "@/components/patients/patient-form-values";
import { listCoordinators } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { getPatient } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Modifier la fiche" };

export default async function EditPatientPage({
  params,
}: PageProps<"/secretariat/patients/[id]/modifier">) {
  const user = await requireRole("SECRETARIAT");
  const { id } = await params;
  const [patient, coordinators] = await Promise.all([getPatient(user, id), listCoordinators(user)]);
  if (!patient) notFound();

  return (
    <>
      <PageHeader title={`Modifier — ${patient.firstName} ${patient.lastName}`} />
      <div className="bg-card rounded-xl border p-6">
        <PatientForm
          coordinators={coordinators}
          patientId={patient.id}
          redirectTo={`/secretariat/patients/${patient.id}`}
          defaultValues={patientFormValues(patient)}
        />
      </div>
    </>
  );
}
