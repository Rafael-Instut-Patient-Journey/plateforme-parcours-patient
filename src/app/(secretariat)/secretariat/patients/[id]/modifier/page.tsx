import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PatientForm } from "@/components/patients/patient-form";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { getPatient } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Modifier la fiche" };

export default async function EditPatientPage({
  params,
}: PageProps<"/secretariat/patients/[id]/modifier">) {
  const user = await requireRole("SECRETARIAT");
  const { id } = await params;
  const [patient, doctors] = await Promise.all([getPatient(user, id), listDoctors(user)]);
  if (!patient) notFound();

  return (
    <>
      <PageHeader title={`Modifier — ${patient.firstName} ${patient.lastName}`} />
      <div className="bg-card rounded-xl border p-6">
        <PatientForm
          doctors={doctors}
          patientId={patient.id}
          redirectTo={`/secretariat/patients/${patient.id}`}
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
