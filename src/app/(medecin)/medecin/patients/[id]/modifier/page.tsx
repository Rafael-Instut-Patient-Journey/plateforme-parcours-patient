import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PatientForm } from "@/components/patients/patient-form";
import { requireRole } from "@/modules/auth/session";
import { getPatient } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Modifier la fiche" };

export default async function DoctorEditPatientPage({
  params,
}: PageProps<"/medecin/patients/[id]/modifier">) {
  const user = await requireRole("MEDECIN");
  const { id } = await params;
  const patient = await getPatient(user, id);
  if (!patient) notFound();

  return (
    <>
      <PageHeader
        title={`Modifier — ${patient.firstName} ${patient.lastName}`}
        description="Le médecin référent et l'archivage restent gérés par le secrétariat."
      />
      <div className="bg-card rounded-xl border p-6">
        <PatientForm
          doctors={[]}
          canChooseDoctor={false}
          patientId={patient.id}
          redirectTo={`/medecin/patients/${patient.id}`}
          defaultValues={{
            firstName: patient.firstName,
            lastName: patient.lastName,
            birthDate: patient.birthDate.toISOString().slice(0, 10),
            phone: patient.phone,
            email: patient.email,
            institute: patient.institute,
            primaryDoctorId: patient.primaryDoctorId,
          }}
        />
      </div>
    </>
  );
}
