import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PatientForm } from "@/components/patients/patient-form";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Nouveau patient" };

export default async function NewPatientPage() {
  const user = await requireRole("SECRETARIAT");
  const doctors = await listDoctors(user);

  return (
    <>
      <PageHeader
        title="Nouveau patient"
        description="Les champs marqués d'un astérisque sont obligatoires."
      />
      <div className="bg-card rounded-xl border p-6">
        <PatientForm doctors={doctors} redirectTo="/secretariat/patients/{id}" />
      </div>
    </>
  );
}
